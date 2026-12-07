import { useEffect, useState } from 'react';
import { useToast } from '../context/ToastContext.jsx';
import {
  currentSubscription,
  disablePush,
  enablePush,
  fetchPushConfig,
  isPushSupported,
  needsHomeScreenInstall,
  permissionState,
  sendTestPush,
} from '../pwa/push.js';

const INSTALL_HINT =
  'iPhone ve iPad’de bildirim için önce siteyi ana ekrana ekleyin: Safari’de Paylaş düğmesine, ardından "Ana Ekrana Ekle"ye dokunun. Sonra ana ekrandaki Şükran App simgesinden açıp tekrar deneyin.';

/**
 * Personel paneli üst çubuğundaki bildirim düğmesi (işletme sahibi, mutfak, garson).
 * Açılınca bu cihaza, uygulama kapalıyken de yeni sipariş ve garson çağrısı bildirimi gelir.
 * Sunucuda bildirimler kapalıysa düğme hiç görünmez.
 */
export default function PushToggle() {
  const toast = useToast();
  const [available, setAvailable] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const config = await fetchPushConfig();
      if (cancelled || !config.enabled) return;
      if (!isPushSupported() && !needsHomeScreenInstall()) return;
      setAvailable(true);
      const subscription = permissionState() === 'granted' ? await currentSubscription() : null;
      if (!cancelled) setEnabled(Boolean(subscription));
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (!available) return null;

  const handleClick = async () => {
    if (busy) return;
    setBusy(true);
    try {
      if (enabled) {
        await disablePush('staff');
        setEnabled(false);
        toast.info('Bu cihazda bildirimler kapatıldı.');
        return;
      }

      const result = await enablePush('staff');
      if (result === 'granted') {
        setEnabled(true);
        toast.success('Bildirimler açıldı. Deneme bildirimi gönderildi.');
        sendTestPush().catch(() => undefined);
      } else if (result === 'install-required') {
        toast.info(INSTALL_HINT, { duration: 15000 });
      } else if (result === 'denied') {
        toast.warning('Bildirim izni verilmedi. Tarayıcı ayarlarından bu site için bildirimlere izin verip tekrar deneyin.');
      } else {
        toast.error('Bu tarayıcı bildirimleri desteklemiyor.');
      }
    } catch {
      toast.error('Bildirimler açılamadı. Lütfen tekrar deneyin.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={busy}
      className={`h-10 px-3 md:px-4 rounded-full border transition-all flex items-center gap-2 font-label-md text-label-sm disabled:opacity-60 ${
        enabled
          ? 'bg-primary-container text-on-primary-container border-primary-container'
          : 'bg-surface-container-low text-on-surface-variant border-outline-variant hover:bg-surface-container-high'
      }`}
      aria-pressed={enabled}
      aria-label={enabled ? 'Bu cihazda bildirimleri kapat' : 'Bu cihazda bildirimleri aç'}
      title={enabled ? 'Bu cihaza sipariş ve garson çağrısı bildirimi geliyor' : 'Uygulama kapalıyken de sipariş bildirimi almak için açın'}
    >
      <span className="material-symbols-outlined text-[20px]">
        {enabled ? 'notifications_active' : 'notifications_off'}
      </span>
      <span className="hidden md:inline">{enabled ? 'Bildirim Açık' : 'Bildirimleri Aç'}</span>
    </button>
  );
}
