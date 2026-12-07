import { useEffect, useState } from 'react';
import { onOpenCookiePreferences, readCookieConsent, saveCookieConsent } from '../privacy/cookieConsent.js';

/**
 * Çerez bandı: ilk ziyarette sayfanın altında çıkar, seçim yapılınca bir daha çıkmaz.
 * "Yalnızca Zorunlu" ile "Tümünü Kabul Et" aynı belirginlikte: ret seçeneğini gizlemek
 * ya da zorlaştırmak KVKK Kurulu'nun çerez rehberine aykırıdır.
 */
export default function CookieConsent() {
  const [isOpen, setIsOpen] = useState(() => readCookieConsent() === null);

  useEffect(() => onOpenCookiePreferences(() => setIsOpen(true)), []);

  if (!isOpen) return null;

  const choose = (choice) => {
    saveCookieConsent(choice);
    setIsOpen(false);
  };

  return (
    <div
      role="dialog"
      aria-live="polite"
      aria-label="Çerez tercihleri"
      className="fixed inset-x-3 bottom-3 z-[90] mx-auto max-w-3xl rounded-2xl border border-[#DFE4E0] bg-white p-4 shadow-2xl sm:p-5"
    >
      <p className="text-sm font-bold text-[#002819]">Çerezler ve tarayıcı depolaması</p>
      <p className="mt-1 text-xs leading-relaxed text-[#404943] sm:text-sm">
        Sitenin çalışması için zorunlu çerezler ve tarayıcı depolaması kullanıyoruz: oturumunuz, sepetiniz, masa
        oturumunuz, bot koruması ve güvenli ödeme sayfası. Reklam ya da izleme çerezi kullanmıyoruz. Ayrıntılar için{' '}
        <a href="/cerez-politikasi" className="font-medium text-[#002819] underline">
          Çerez Politikası
        </a>
        .
      </p>
      <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:justify-end">
        <button
          type="button"
          onClick={() => choose('necessary')}
          className="rounded-xl border border-[#002819] px-4 py-2.5 text-sm font-semibold text-[#002819] hover:bg-[#F1F4F2]"
        >
          Yalnızca Zorunlu
        </button>
        <button
          type="button"
          onClick={() => choose('all')}
          className="rounded-xl border border-[#002819] bg-[#002819] px-4 py-2.5 text-sm font-semibold text-white hover:opacity-90"
        >
          Tümünü Kabul Et
        </button>
      </div>
    </div>
  );
}
