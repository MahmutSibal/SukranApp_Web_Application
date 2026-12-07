import { useCallback, useEffect, useRef, useState } from 'react';

import { siteDesignApi } from '../../api/siteDesign.js';
import { useToast } from '../../context/ToastContext.jsx';

/** Sitede hâlihazırda bulunan görseller (public/images); yüklemeden de seçilebilir. */
const BUILT_IN = [
  '/images/ana-sayfa-restoran.webp',
  '/images/sukran-panel-cihazlar.jpg',
  '/images/kayit-restoran.jpg',
  '/images/giris-restoran.jpg',
  '/images/hakkimizda-tablet.jpg',
  '/images/hizmetler-restoran.jpg',
  '/images/iletisim-restoran.jpg',
  '/images/yonetim-merkezi-arka-plan.webp',
  '/sukranapp.webp?v=3',
];

function formatSize(bytes) {
  if (!bytes) return '';
  return bytes > 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.round(bytes / 1024)} KB`;
}

/**
 * Medya kütüphanesi. picker=true iken modal olarak açılır ve seçilen görselin adresini onPick'e verir.
 */
export default function MediaLibrary({ picker = false, onPick, onClose }) {
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setItems((await siteDesignApi.getMedia()) ?? []);
    } catch {
      toast.error('Medya listesi alınamadı.');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    const first = setTimeout(load, 0);
    return () => clearTimeout(first);
  }, [load]);

  const upload = async (files) => {
    const list = [...(files ?? [])].filter((file) => /\.(png|jpe?g|webp)$/i.test(file.name));
    if (list.length === 0) {
      toast.error('Yalnızca PNG, JPG ve WEBP görseller yüklenebilir.');
      return;
    }
    setUploading(true);
    try {
      for (const file of list) {
        if (file.size > 5 * 1024 * 1024) {
          toast.error(`${file.name}: 5 MB sınırını aşıyor.`);
          continue;
        }
        const item = await siteDesignApi.uploadMedia(file);
        setItems((current) => [item, ...current]);
      }
      toast.success('Görsel yüklendi.');
    } catch (error) {
      toast.error(error?.message || 'Görsel yüklenemedi.');
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const remove = async (item) => {
    if (!window.confirm(`"${item.fileName}" kütüphaneden kaldırılsın mı? Yayındaki sayfalarda kullanılıyorsa görünmeye devam eder.`)) return;
    try {
      await siteDesignApi.deleteMedia(item.id);
      setItems((current) => current.filter((media) => media.id !== item.id));
    } catch {
      toast.error('Görsel kaldırılamadı.');
    }
  };

  const copy = async (url) => {
    try {
      await navigator.clipboard.writeText(url);
      toast.success('Adres kopyalandı.');
    } catch {
      window.prompt('Görsel adresi:', url);
    }
  };

  const tile = (url, key, extra) => (
    <div key={key} className="group relative overflow-hidden rounded-lg border border-[#DFE4E0] bg-[#F3F4F5]">
      <button type="button" onClick={() => (picker ? onPick?.(url) : copy(url))} className="block aspect-[4/3] w-full">
        <img src={url} alt="" loading="lazy" className="h-full w-full object-cover transition group-hover:scale-105" />
      </button>
      <div className="flex items-center justify-between gap-1 bg-white px-2 py-1.5 text-[11px] text-[#59635D]">
        <span className="truncate">{extra?.name ?? url.split('/').pop()}</span>
        <span className="flex-shrink-0">{extra?.size}</span>
      </div>
      {extra?.onDelete && (
        <button
          type="button"
          onClick={extra.onDelete}
          title="Kaldır"
          className="absolute right-1.5 top-1.5 hidden h-7 w-7 items-center justify-center rounded-md bg-white/90 text-[#BA1A1A] shadow group-hover:flex"
        >
          <span className="material-symbols-outlined text-[18px]">delete</span>
        </button>
      )}
    </div>
  );

  const body = (
    <div className="space-y-4">
      <div
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          upload(event.dataTransfer.files);
        }}
        className={`flex flex-col items-center gap-2 rounded-xl border-2 border-dashed px-4 py-6 text-center transition ${dragging ? 'border-[#06402B] bg-[#06402B]/5' : 'border-[#C0C9C1] bg-white'}`}
      >
        <span className="material-symbols-outlined text-3xl text-[#06402B]">upload</span>
        <p className="text-sm text-[#404943]">Görselleri buraya sürükleyin veya</p>
        <button
          type="button"
          disabled={uploading}
          onClick={() => inputRef.current?.click()}
          className="rounded-lg bg-[#06402B] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
        >
          {uploading ? 'Yükleniyor...' : 'Bilgisayardan seç'}
        </button>
        <span className="text-[11px] text-[#59635D]">PNG, JPG, WEBP. En fazla 5 MB.</span>
        <input ref={inputRef} type="file" accept=".png,.jpg,.jpeg,.webp" multiple hidden onChange={(event) => upload(event.target.files)} />
      </div>

      <div>
        <h4 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-[#59635D]">Yüklenenler</h4>
        {loading ? (
          <p className="text-sm text-[#59635D]">Yükleniyor...</p>
        ) : items.length === 0 ? (
          <p className="text-sm text-[#59635D]">Henüz görsel yüklenmedi.</p>
        ) : (
          <div className={`grid gap-3 ${picker ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-2'}`}>
            {items.map((item) =>
              tile(item.url, item.id, { name: item.fileName, size: formatSize(item.sizeBytes), onDelete: () => remove(item) }),
            )}
          </div>
        )}
      </div>

      <div>
        <h4 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-[#59635D]">Sitedeki görseller</h4>
        <div className={`grid gap-3 ${picker ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-2'}`}>{BUILT_IN.map((url) => tile(url, url))}</div>
      </div>
      {!picker && <p className="text-[11px] text-[#59635D]">Bir görsele tıklayınca adresi kopyalanır.</p>}
    </div>
  );

  if (!picker) return body;

  return (
    <div className="fixed inset-0 z-[2000] flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div
        className="max-h-[85vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-[#F8F9FA] p-5 shadow-2xl"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Medya kütüphanesi"
      >
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-semibold text-[#191C1D]">Görsel seçin</h3>
          <button type="button" onClick={onClose} className="flex h-9 w-9 items-center justify-center rounded-lg hover:bg-black/5" aria-label="Kapat">
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>
        {body}
      </div>
    </div>
  );
}
