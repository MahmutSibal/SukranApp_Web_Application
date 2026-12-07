import { useEffect, useState } from 'react';
import {
  currentSubscription,
  enablePush,
  fetchPushConfig,
  isPushSupported,
  needsHomeScreenInstall,
  permissionState,
} from '../pwa/push.js';

const DISMISS_KEY = 'sukran_ready_prompt_dismissed';

/**
 * Masadaki müşteriye: "Siparişiniz hazır olunca haber verelim mi?"
 * Kabul ederse bu masa oturumu boyunca, telefon kilitliyken de "Siparişiniz hazır" bildirimi gelir.
 * Oturum kapanınca bildirim gitmez. Kapatılırsa o oturumda bir daha sorulmaz.
 * iPhone'da bildirim için ana ekrana ekleme gerekir; orada kısa bir açıklama gösterilir.
 */
export default function CustomerReadyPrompt({ sessionKey }) {
  const [mode, setMode] = useState('hidden'); // hidden | ask | install | done | denied
  const [busy, setBusy] = useState(false);
  const dismissKey = `${DISMISS_KEY}:${sessionKey}`;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (sessionStorage.getItem(dismissKey)) return;
      const config = await fetchPushConfig();
      if (cancelled || !config.enabled) return;
      if (!isPushSupported()) {
        if (needsHomeScreenInstall()) setMode('install');
        return;
      }
      if (permissionState() === 'denied') return;
      const subscription = permissionState() === 'granted' ? await currentSubscription() : null;
      if (cancelled) return;
      setMode(subscription ? 'hidden' : 'ask');
    })();
    return () => {
      cancelled = true;
    };
  }, [dismissKey]);

  if (mode === 'hidden') return null;

  const dismiss = () => {
    sessionStorage.setItem(dismissKey, '1');
    setMode('hidden');
  };

  const accept = async () => {
    setBusy(true);
    try {
      const result = await enablePush('customer');
      if (result === 'granted') setMode('done');
      else if (result === 'install-required') setMode('install');
      else if (result === 'denied') setMode('denied');
      else setMode('hidden');
    } catch {
      setMode('hidden');
    } finally {
      setBusy(false);
    }
  };

  const box = 'rounded-2xl border border-[#D4AF37]/40 bg-white p-3 shadow-sm';

  if (mode === 'done') {
    return (
      <div className={`${box} flex items-center gap-2`} role="status">
        <span className="material-symbols-outlined text-[#06402B]">notifications_active</span>
        <p className="text-[11px] text-[#191C1D]">Tamam. Siparişiniz hazır olunca bu telefona bildirim gelecek.</p>
      </div>
    );
  }

  if (mode === 'denied') {
    return (
      <div className={`${box} flex items-start justify-between gap-2`} role="status">
        <p className="text-[11px] text-[#59635D]">Bildirim izni verilmedi. Siparişinizin durumunu bu ekrandan takip edebilirsiniz.</p>
        <button type="button" onClick={dismiss} className="text-[11px] font-semibold text-[#06402B]">Kapat</button>
      </div>
    );
  }

  if (mode === 'install') {
    return (
      <div className={box}>
        <div className="flex items-start gap-2">
          <span className="material-symbols-outlined text-[#D4AF37]">add_to_home_screen</span>
          <p className="flex-1 text-[11px] leading-relaxed text-[#191C1D]">
            Siparişiniz hazır olunca haber almak için menüyü ana ekrana ekleyin: Safari’de Paylaş düğmesine, ardından
            &quot;Ana Ekrana Ekle&quot;ye dokunun ve menüyü oradan açın.
          </p>
        </div>
        <div className="mt-2 flex justify-end">
          <button type="button" onClick={dismiss} className="text-[11px] font-semibold text-[#06402B]">Anladım</button>
        </div>
      </div>
    );
  }

  return (
    <div className={box}>
      <div className="flex items-start gap-2">
        <span className="material-symbols-outlined text-[#D4AF37]">notifications</span>
        <div className="flex-1">
          <p className="font-['Montserrat',sans-serif] text-xs font-bold text-[#191C1D]">Hazır olunca haber verelim mi?</p>
          <p className="text-[11px] text-[#59635D]">Telefonunuz kilitliyken de bildirim gelir. Yalnızca bu ziyaret boyunca.</p>
        </div>
      </div>
      <div className="mt-2 flex justify-end gap-3">
        <button type="button" onClick={dismiss} className="text-[11px] font-semibold text-[#59635D]">Hayır</button>
        <button
          type="button"
          onClick={accept}
          disabled={busy}
          className="rounded-full bg-[#06402B] px-3 py-1.5 text-[11px] font-bold text-white disabled:opacity-60"
        >
          Evet, haber ver
        </button>
      </div>
    </div>
  );
}
