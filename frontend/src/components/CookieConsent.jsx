import { useEffect, useState } from 'react';
import { onOpenCookiePreferences, readCookieConsent, saveCookieConsent, setCookieBannerOpen } from '../privacy/cookieConsent.js';
import { useSiteDesign } from '../siteDesign/context.js';
import { useTx } from '../i18n/useTx.js';

/**
 * Çerez bandı: ilk ziyarette sayfanın altında çıkar, seçim yapılınca bir daha çıkmaz.
 * "Yalnızca Zorunlu" ile "Tümünü Kabul Et" aynı belirginlikte: ret seçeneğini gizlemek
 * ya da zorlaştırmak KVKK Kurulu'nun çerez rehberine aykırıdır.
 */
export default function CookieConsent() {
  const tx = useTx();
  const { isPreview } = useSiteDesign();
  const [isOpen, setIsOpen] = useState(() => readCookieConsent() === null);

  useEffect(() => onOpenCookiePreferences(() => setIsOpen(true)), []);

  const visible = isOpen && !isPreview;
  useEffect(() => {
    setCookieBannerOpen(visible);
    return () => setCookieBannerOpen(false);
  }, [visible]);

  // Tasarım önizlemesinde (iframe) çerez bandı gösterilmez: önizlemeyi kapatmasın.
  if (!isOpen || isPreview) return null;

  const choose = (choice) => {
    saveCookieConsent(choice);
    setIsOpen(false);
  };

  return (
    <div
      role="dialog"
      aria-live="polite"
      aria-label={tx("Çerez tercihleri")}
      className="fixed inset-x-3 bottom-3 z-[90] mx-auto max-w-3xl rounded-2xl border border-th-line bg-white p-4 shadow-2xl sm:p-5"
    >
      <p className="text-sm font-bold text-th-brand-dark">{tx("Çerezler ve tarayıcı depolaması")}</p>
      <p className="mt-1 text-xs leading-relaxed text-th-muted-strong sm:text-sm">
        {tx("Sitenin çalışması için zorunlu çerezler ve tarayıcı depolaması kullanıyoruz: oturumunuz, sepetiniz, masa oturumunuz, bot koruması ve güvenli ödeme sayfası. Reklam ya da izleme çerezi kullanmıyoruz. Ayrıntılar için")}{' '}
        <a href="/cerez-politikasi" className="font-medium text-th-brand-dark underline">
          {tx("Çerez Politikası")}
        </a>
        .
      </p>
      <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:justify-end">
        <button
          type="button"
          onClick={() => choose('necessary')}
          className="rounded-xl border border-th-brand-dark px-4 py-2.5 text-sm font-semibold text-th-brand-dark hover:bg-[#F1F4F2]"
        >
          {tx("Yalnızca Zorunlu")}
        </button>
        <button
          type="button"
          onClick={() => choose('all')}
          className="rounded-xl border border-th-brand-dark bg-th-brand-dark px-4 py-2.5 text-sm font-semibold text-white hover:opacity-90"
        >
          {tx("Tümünü Kabul Et")}
        </button>
      </div>
    </div>
  );
}
