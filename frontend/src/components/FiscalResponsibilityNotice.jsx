import { Link } from 'react-router-dom';

/**
 * İşletme paneli hatırlatması: satışlara ilişkin mali belgeyi (fiş/fatura) işletme düzenler.
 * Şükran App'teki sipariş ve ödeme kayıtları mali belge yerine geçmez.
 * Metin Kullanım Koşulları'ndaki "İşletmenin mali yükümlülükleri" maddesiyle aynı içeriktedir.
 */
export default function FiscalResponsibilityNotice({ className = '' }) {
  return (
    <aside
      role="note"
      className={`flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-md text-amber-950 ${className}`}
    >
      <span className="material-symbols-outlined text-amber-700 mt-0.5" aria-hidden="true">receipt_long</span>
      <div className="text-[13px] leading-relaxed">
        <p className="font-semibold mb-1">Fiş ve fatura sizin sorumluluğunuzdadır</p>
        <p>
          Müşterilerinize yaptığınız her satış için ödeme kaydedici cihaz (yazar kasa) fişi, e-Arşiv fatura veya e-Fatura
          düzenlemek işletmenizin yasal yükümlülüğüdür. Bu, QR menüden kartla ödenen siparişler için de geçerlidir.
          Şükran App&apos;teki sipariş, adisyon ve ödeme kayıtları mali belge yerine geçmez. Ayrıntılar için{' '}
          <Link to="/kullanim-kosullari" target="_blank" rel="noopener noreferrer" className="underline font-medium">
            Kullanım Koşulları
          </Link>
          ; uygulama için mali müşavirinize danışın.
        </p>
      </div>
    </aside>
  );
}
