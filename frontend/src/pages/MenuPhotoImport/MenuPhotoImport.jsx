import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { categoriesApi } from '../../api/categories.js';
import { menuItemsApi } from '../../api/menuItems.js';
import { menuPhotoImportApi } from '../../api/menuPhotoImport.js';
import { ApiError } from '../../api/client.js';

const MAX_BYTES = 5 * 1024 * 1024;
const ACCEPTED = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

const toRow = (item, index) => ({
  key: `${index}-${item.name}`,
  selected: true,
  name: item.name ?? '',
  category: item.category ?? '',
  price: item.price == null ? '' : String(item.price / 100),
  recipe: item.description ?? '',
  ingredients: (item.ingredients ?? []).join(', '),
  averagePreparationTime: '10',
});

const sameName = (a, b) => a.trim().toLocaleLowerCase('tr-TR') === b.trim().toLocaleLowerCase('tr-TR');

/** Menü fotoğrafından ürün önerisi alır; sahip düzeltip onaylayınca ürünler tek tek kaydedilir. */
export default function MenuPhotoImport() {
  const navigate = useNavigate();
  const toast = useToast();
  const { user } = useAuth();

  const [enabled, setEnabled] = useState(null);
  const [allowed, setAllowed] = useState(true);
  const [categories, setCategories] = useState([]);
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [rows, setRows] = useState([]);
  const [isReading, setIsReading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [progress, setProgress] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    menuPhotoImportApi
      .status()
      .then((res) => {
        setEnabled(Boolean(res?.enabled));
        setAllowed(res?.allowed !== false);
      })
      .catch(() => setEnabled(false));
  }, []);

  useEffect(() => {
    if (user?.restaurantId) {
      categoriesApi.getByRestaurant(user.restaurantId).then(setCategories).catch(() => {});
    }
  }, [user?.restaurantId]);

  useEffect(() => () => previewUrl && URL.revokeObjectURL(previewUrl), [previewUrl]);

  const selectedCount = useMemo(() => rows.filter((row) => row.selected).length, [rows]);

  const handleFile = (event) => {
    const picked = event.target.files?.[0];
    event.target.value = '';
    if (!picked) return;
    if (!ACCEPTED.includes(picked.type)) {
      toast.warning('Yalnızca JPG, PNG, WEBP veya GIF fotoğraf yükleyebilirsiniz.');
      return;
    }
    if (picked.size > MAX_BYTES) {
      toast.warning('Fotoğraf en fazla 5 MB olabilir.');
      return;
    }
    setFile(picked);
    setPreviewUrl(URL.createObjectURL(picked));
    setRows([]);
    setError('');
  };

  const handleRead = async () => {
    if (!file) return;
    setIsReading(true);
    setError('');
    try {
      const res = await menuPhotoImportApi.read(file);
      const items = res?.items ?? [];
      setRows(items.map(toRow));
      if (items.length === 0) setError('Fotoğrafta ürün bulunamadı. Menünün net ve düz çekildiği bir fotoğraf deneyin.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Fotoğraf okunamadı.');
    } finally {
      setIsReading(false);
    }
  };

  const updateRow = (key, field, value) =>
    setRows((prev) => prev.map((row) => (row.key === key ? { ...row, [field]: value } : row)));

  const toggleAll = (value) => setRows((prev) => prev.map((row) => ({ ...row, selected: value })));

  const handleSave = async () => {
    const chosen = rows.filter((row) => row.selected);
    if (chosen.length === 0) {
      toast.warning('Kaydetmek için en az bir ürün seçin.');
      return;
    }
    const invalid = chosen.find((row) => {
      const price = Number(String(row.price).replace(',', '.'));
      return !row.name.trim() || !row.category.trim() || row.price === '' || !Number.isFinite(price) || price < 0;
    });
    if (invalid) {
      toast.warning(`"${invalid.name || 'Adsız ürün'}" için ad, kategori ve geçerli bir fiyat girin.`);
      return;
    }

    setIsSaving(true);
    setError('');
    const known = [...categories];
    let saved = 0;
    const failed = [];
    try {
      // Önce listede olmayan kategoriler oluşturulur.
      const missing = [];
      for (const row of chosen) {
        const name = row.category.trim();
        if (!known.some((c) => sameName(c.name, name)) && !missing.some((m) => sameName(m, name))) missing.push(name);
      }
      for (const name of missing) {
        setProgress(`Kategori oluşturuluyor: ${name}`);
        const { categoryId } = await categoriesApi.create({ restaurantId: user.restaurantId, name, description: '', imageUrl: '', nameEn: null });
        known.push({ id: categoryId, name });
      }

      for (const [index, row] of chosen.entries()) {
        setProgress(`Ürünler kaydediliyor: ${index + 1} / ${chosen.length}`);
        const category = known.find((c) => sameName(c.name, row.category))?.name ?? row.category.trim();
        const ingredients = row.ingredients.split(',').map((x) => x.trim()).filter(Boolean);
        try {
          await menuItemsApi.create({
            restaurantId: user.restaurantId,
            category,
            name: row.name.trim(),
            imageUrl: '',
            ingredients,
            ingredientPrices: ingredients.map(() => null),
            recipe: row.recipe.trim() || null,
            averagePreparationTime: Math.max(0, Number(row.averagePreparationTime) || 0),
            price: Math.round(Number(String(row.price).replace(',', '.')) * 100),
            isAvailable: true,
            calories: null,
            stockQuantity: null,
            nameEn: null,
            recipeEn: null,
          });
          saved += 1;
        } catch (err) {
          failed.push(`${row.name}: ${err instanceof ApiError ? err.message : 'kaydedilemedi'}`);
        }
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Kategori oluşturulamadı.');
    } finally {
      setIsSaving(false);
      setProgress('');
    }

    if (failed.length > 0) {
      setError(`${saved} ürün kaydedildi, ${failed.length} ürün kaydedilemedi: ${failed.join('; ')}`);
      setRows((prev) => prev.filter((row) => !row.selected || failed.some((f) => f.startsWith(`${row.name}:`))));
    } else if (saved > 0) {
      toast.success(`${saved} ürün menüye eklendi.`);
      navigate('/admin/products');
    }
  };

  const inputClass =
    'w-full bg-surface-container-lowest border border-outline-variant rounded-lg px-3 py-2 font-body-md text-body-md text-on-background focus:outline-none focus:border-primary';

  return (
    <div className="max-w-[1400px] mx-auto flex flex-col gap-lg">
      <section className="flex flex-col md:flex-row md:items-end justify-between gap-md">
        <div>
          <h2 className="font-headline-lg text-headline-lg text-on-background mb-2">Fotoğraftan Ürün Ekle</h2>
          <p className="font-body-lg text-body-lg text-on-surface-variant">
            Menünüzün fotoğrafını yükleyin; ürünler otomatik okunsun. Kaydetmeden önce listeyi kontrol edip düzeltebilirsiniz.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/admin/products')}
          className="border border-outline-variant text-on-background px-6 py-3 rounded-lg font-label-md text-label-md hover:bg-surface-container transition-colors"
        >
          Ürünlere dön
        </button>
      </section>

      {enabled === false && (
        <section className="bg-surface-container-lowest border border-outline-variant rounded-xl p-md">
          <p className="font-body-md text-body-md text-on-surface-variant">
            Fotoğraftan ürün girişi şu anda kullanılamıyor. Ürünlerinizi “Yeni Ürün Ekle” ile tek tek ekleyebilirsiniz.
          </p>
        </section>
      )}

      {enabled && !allowed && (
        <section className="bg-surface-container-lowest border border-outline-variant rounded-xl p-md flex flex-col sm:flex-row sm:items-center justify-between gap-md">
          <p className="font-body-md text-body-md text-on-surface-variant">
            Fotoğraftan ürün girişi Gold ve Kurumsal paketlerde bulunuyor. Paketinizi yükselterek menünüzü tek fotoğrafla
            ekleyebilirsiniz.
          </p>
          <button
            type="button"
            onClick={() => navigate('/admin/subscription')}
            className="bg-primary text-on-primary px-6 py-3 rounded-lg font-label-md text-label-md hover:opacity-90 transition-opacity whitespace-nowrap"
          >
            Paketi yükselt
          </button>
        </section>
      )}

      {enabled && allowed && (
        <section className="bg-surface-container-lowest border border-outline-variant rounded-xl p-md ambient-shadow flex flex-col gap-md">
          <div className="flex flex-col sm:flex-row gap-md sm:items-center">
            <label className="cursor-pointer bg-primary-container text-on-primary-container px-6 py-3 rounded-lg font-label-md text-label-md hover:opacity-90 transition-opacity inline-flex items-center gap-2 justify-center">
              <span className="material-symbols-outlined">photo_camera</span>
              {file ? 'Başka fotoğraf seç' : 'Menü fotoğrafı seç'}
              <input type="file" accept={ACCEPTED.join(',')} className="hidden" onChange={handleFile} disabled={isReading || isSaving} />
            </label>
            {file && (
              <button
                type="button"
                onClick={handleRead}
                disabled={isReading || isSaving}
                className="bg-primary text-on-primary px-6 py-3 rounded-lg font-label-md text-label-md hover:opacity-90 transition-opacity disabled:opacity-60 inline-flex items-center gap-2 justify-center"
              >
                <span className={`material-symbols-outlined ${isReading ? 'animate-spin' : ''}`}>
                  {isReading ? 'progress_activity' : 'auto_awesome'}
                </span>
                {isReading ? 'Okunuyor, bu 1 dakika kadar sürebilir…' : 'Ürünleri oku'}
              </button>
            )}
          </div>

          <p className="font-body-sm text-body-sm text-on-surface-variant">
            Fotoğraf, ürünleri okumak için Google’ın Gemini yapay zekâ hizmetine gönderilir ve okunduktan sonra
            sunucumuzda saklanmaz. Kişisel bilgi (fiş, kimlik, müşteri bilgisi) içeren fotoğraf yüklemeyin.
            Fiyatları kaydetmeden önce mutlaka kontrol edin.
          </p>

          {previewUrl && (
            <img src={previewUrl} alt="Seçilen menü fotoğrafı" className="max-h-72 w-auto self-start rounded-lg border border-outline-variant object-contain" />
          )}
        </section>
      )}

      {error && (
        <div className="bg-error-container text-on-error-container rounded-lg px-md py-sm font-body-md text-body-md" role="alert">
          {error}
        </div>
      )}

      {rows.length > 0 && (
        <section className="bg-surface-container-lowest border border-outline-variant rounded-xl p-md ambient-shadow flex flex-col gap-md">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-sm">
            <h3 className="font-headline-sm text-headline-sm text-on-background">
              Bulunan ürünler ({selectedCount} / {rows.length} seçili)
            </h3>
            <div className="flex gap-sm">
              <button type="button" onClick={() => toggleAll(true)} className="font-label-md text-label-md text-primary hover:underline">Tümünü seç</button>
              <button type="button" onClick={() => toggleAll(false)} className="font-label-md text-label-md text-primary hover:underline">Seçimi kaldır</button>
            </div>
          </div>

          <datalist id="photo-import-categories">
            {categories.map((c) => <option key={c.id} value={c.name} />)}
          </datalist>

          <div className="flex flex-col gap-sm">
            {rows.map((row) => (
              <div
                key={row.key}
                className={`grid grid-cols-1 md:grid-cols-[auto_2fr_1.5fr_1fr_0.8fr] gap-sm items-start border border-outline-variant rounded-lg p-sm ${row.selected ? '' : 'opacity-50'}`}
              >
                <label className="flex items-center gap-2 md:pt-2">
                  <input type="checkbox" checked={row.selected} onChange={(e) => updateRow(row.key, 'selected', e.target.checked)} />
                  <span className="md:hidden font-label-md text-label-md">Ekle</span>
                </label>
                <div className="flex flex-col gap-1">
                  <input className={inputClass} value={row.name} onChange={(e) => updateRow(row.key, 'name', e.target.value)} placeholder="Ürün adı" aria-label="Ürün adı" maxLength={150} />
                  <input className={inputClass} value={row.recipe} onChange={(e) => updateRow(row.key, 'recipe', e.target.value)} placeholder="Açıklama (isteğe bağlı)" aria-label="Açıklama" maxLength={2000} />
                  <input className={inputClass} value={row.ingredients} onChange={(e) => updateRow(row.key, 'ingredients', e.target.value)} placeholder="İçindekiler, virgülle ayırın (isteğe bağlı)" aria-label="İçindekiler" />
                </div>
                <input className={inputClass} list="photo-import-categories" value={row.category} onChange={(e) => updateRow(row.key, 'category', e.target.value)} placeholder="Kategori" aria-label="Kategori" maxLength={100} />
                <div className="relative">
                  <input className={`${inputClass} pr-8`} inputMode="decimal" value={row.price} onChange={(e) => updateRow(row.key, 'price', e.target.value)} placeholder="Fiyat" aria-label="Fiyat (TL)" />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant">₺</span>
                </div>
                <div className="relative">
                  <input className={`${inputClass} pr-10`} inputMode="numeric" value={row.averagePreparationTime} onChange={(e) => updateRow(row.key, 'averagePreparationTime', e.target.value.replace(/\D/g, ''))} aria-label="Hazırlama süresi (dakika)" title="Hazırlama süresi (dakika)" />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-sm">dk</span>
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-end gap-md">
            {progress && <span className="font-body-md text-body-md text-on-surface-variant">{progress}</span>}
            <button
              type="button"
              onClick={handleSave}
              disabled={isSaving || selectedCount === 0}
              className="bg-primary-container text-on-primary-container px-6 py-3 rounded-lg font-label-md text-label-md hover:opacity-90 transition-opacity disabled:opacity-60 inline-flex items-center gap-2 justify-center"
            >
              <span className="material-symbols-outlined">save</span>
              {isSaving ? 'Kaydediliyor…' : `Seçilen ${selectedCount} ürünü kaydet`}
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
