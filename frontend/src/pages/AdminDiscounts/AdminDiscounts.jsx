import { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { ApiError } from '../../api/client.js';
import { discountsApi } from '../../api/discounts.js';

const PERCENT_OPTIONS = [5, 10, 15, 20, 25, 30];

/**
 * Sakin saat indirimi: restoran yoğun değilken açılan masalara otomatik indirim.
 * Sahibi oranı ve "yoğun" sayılacak doluluk eşiğini seçer; gerisi kendiliğinden işler.
 */
export default function AdminDiscounts() {
  const { user } = useAuth();
  const toast = useToast();
  const restaurantId = user?.restaurantId;
  const [status, setStatus] = useState(null);
  const [form, setForm] = useState({ enabled: false, percent: 10, busyThresholdPercent: 50 });
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!restaurantId) return undefined;
    let cancelled = false;
    const load = () =>
      discountsApi
        .getSettings(restaurantId)
        .then((data) => {
          if (cancelled) return;
          setStatus(data);
          setError('');
          // Form yalnızca ilk yüklemede doldurulur; düzenleme sırasında 30 sn'lik yenileme ezmesin.
          setForm((prev) => (prev.loaded ? prev : { enabled: data.enabled, percent: data.percent, busyThresholdPercent: data.busyThresholdPercent, loaded: true }));
        })
        .catch((err) => !cancelled && setError(err instanceof ApiError ? err.message : 'İndirim ayarları yüklenemedi.'));
    load();
    // Doluluk değiştikçe durum güncel kalsın.
    const timer = setInterval(load, 30000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [restaurantId]);

  const save = async (event) => {
    event.preventDefault();
    setIsSaving(true);
    try {
      const { enabled, percent, busyThresholdPercent } = form;
      const data = await discountsApi.updateSettings(restaurantId, { enabled, percent, busyThresholdPercent });
      setStatus(data);
      toast.success(form.enabled ? 'Sakin saat indirimi açıldı.' : 'Sakin saat indirimi kapatıldı.');
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Kaydedilemedi.');
    } finally {
      setIsSaving(false);
    }
  };

  const example = Math.round((100 * (100 - form.percent)) / 100);

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-lg">
      <section>
        <h2 className="font-headline-lg text-headline-lg text-on-background">Sakin Saat İndirimi</h2>
        <p className="mt-1 text-body-md text-on-surface-variant">
          Restoranınız yoğun değilken açılan masalara otomatik indirim uygulanır. Salon dolunca yeni masalara indirim
          verilmez; boş saatlerde müşteri çekersiniz, yoğun saatlerde kazancınızdan vazgeçmezsiniz.
        </p>
      </section>

      {error && <p className="rounded-xl bg-error-container p-3 text-body-sm text-on-error-container">{error}</p>}

      {status && (
        <section className="grid gap-3 sm:grid-cols-3">
          <Stat label="Şu anki doluluk" value={`%${status.occupancyPercent}`} hint={`${status.occupiedTables} / ${status.totalTables} masa dolu`} />
          <Stat label="Yoğunluk eşiği" value={`%${status.busyThresholdPercent}`} hint="Bu oranın altında indirim var" />
          <Stat
            label="Şu an açılan masa"
            value={status.activeNow ? `%${status.percent} indirim alır` : 'İndirim almaz'}
            hint={!status.enabled ? 'İndirim kapalı' : status.activeNow ? 'Salon sakin' : 'Salon yoğun'}
            highlight={status.activeNow}
          />
        </section>
      )}

      <form onSubmit={save} className="flex flex-col gap-5 rounded-2xl border border-outline-variant bg-surface p-5 shadow-sm">
        <label className="flex items-center justify-between gap-4">
          <span>
            <span className="block font-label-md text-label-md text-on-background">İndirimi aç</span>
            <span className="text-body-sm text-on-surface-variant">Kapalıyken hiçbir masaya indirim uygulanmaz.</span>
          </span>
          <input
            type="checkbox"
            checked={form.enabled}
            onChange={(event) => setForm((prev) => ({ ...prev, enabled: event.target.checked }))}
            className="h-6 w-6 accent-th-brand-dark"
          />
        </label>

        <div>
          <span className="block font-label-md text-label-md text-on-background">İndirim oranı</span>
          <div className="mt-2 flex flex-wrap gap-2">
            {PERCENT_OPTIONS.map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setForm((prev) => ({ ...prev, percent: value }))}
                className={`rounded-xl border px-4 py-2 font-label-md text-label-md ${
                  form.percent === value
                    ? 'border-primary-container bg-primary-container text-on-primary-container'
                    : 'border-outline-variant text-on-surface-variant hover:bg-surface-container-low'
                }`}
              >
                %{value}
              </button>
            ))}
            <label className="flex items-center gap-2 rounded-xl border border-outline-variant px-3">
              <span className="text-body-sm text-on-surface-variant">Diğer %</span>
              <input
                type="number"
                min={1}
                max={90}
                value={form.percent}
                onChange={(event) => setForm((prev) => ({ ...prev, percent: Number(event.target.value) }))}
                className="w-16 bg-transparent py-2 outline-none"
              />
            </label>
          </div>
          <p className="mt-2 text-body-sm text-on-surface-variant">Örnek: 100 TL'lik ürün {example} TL olur.</p>
        </div>

        <div>
          <span className="block font-label-md text-label-md text-on-background">
            Restoran ne zaman yoğun sayılsın? Doluluk %{form.busyThresholdPercent} ve üstü
          </span>
          <input
            type="range"
            min={10}
            max={100}
            step={5}
            value={form.busyThresholdPercent}
            onChange={(event) => setForm((prev) => ({ ...prev, busyThresholdPercent: Number(event.target.value) }))}
            className="mt-3 w-full accent-th-brand-dark"
          />
          <p className="mt-1 text-body-sm text-on-surface-variant">
            Masaların %{form.busyThresholdPercent} kadarı doluyken yeni açılan masalara indirim verilmez.
          </p>
        </div>

        <div className="rounded-xl bg-surface-container-low p-3 text-body-sm text-on-surface-variant">
          İndirim masa açılırken belirlenir ve o masa kapanana kadar değişmez. Müşteri menüde gördüğü indirimi, sonradan
          salon dolsa bile öder. Ayar değişikliği yalnızca bundan sonra açılan masaları etkiler.
        </div>

        <button
          type="submit"
          disabled={isSaving || !restaurantId}
          className="self-start rounded-xl bg-primary-container px-5 py-2.5 font-label-md text-label-md text-on-primary-container disabled:opacity-50"
        >
          {isSaving ? 'Kaydediliyor…' : 'Kaydet'}
        </button>
      </form>
    </div>
  );
}

function Stat({ label, value, hint, highlight }) {
  return (
    <div className={`rounded-2xl border p-4 ${highlight ? 'border-secondary bg-secondary-container/30' : 'border-outline-variant bg-surface'}`}>
      <p className="text-body-sm text-on-surface-variant">{label}</p>
      <p className="mt-1 font-headline-sm text-headline-sm text-on-background">{value}</p>
      <p className="text-body-sm text-on-surface-variant">{hint}</p>
    </div>
  );
}
