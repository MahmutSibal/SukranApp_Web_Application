import { setLang, useLang } from './lang.js';

/** TR / EN dil düğmesi. Seçim cihazda hatırlanır ve QR menüyle ortaktır. */
export default function LanguageToggle({ className = '' }) {
  const lang = useLang();
  const next = lang === 'en' ? 'tr' : 'en';
  return (
    <button
      type="button"
      onClick={() => setLang(next)}
      className={`language-toggle ${className}`}
      aria-label={lang === 'en' ? 'Türkçe’ye geç' : 'Switch to English'}
      title={lang === 'en' ? 'Türkçe' : 'English'}
      lang={next}
    >
      <span className="material-symbols-outlined" aria-hidden="true">language</span>
      {next.toUpperCase()}
    </button>
  );
}
