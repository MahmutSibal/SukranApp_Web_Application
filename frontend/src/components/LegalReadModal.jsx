import { useCallback, useEffect, useRef, useState } from 'react';
import { company, legalPages } from '../pages/Legal/legalDocuments.js';

/**
 * Onay kutusundan önce metni okutma penceresi. Kullanıcı metni pencere içinde en alta kadar
 * kaydırınca "Okudum, anladım, kabul ediyorum" düğmesi açılır; kutu ancak bu düğmeyle işaretlenir.
 *
 * @param {object} props
 * @param {boolean} props.open
 * @param {string} props.title Pencere başlığı.
 * @param {{ path: string, sections?: (heading: string) => boolean }[]} props.documents
 *   Gösterilecek metinler; `sections` verilirse yalnızca ilgili maddeler.
 * @param {() => void} props.onAccept
 * @param {() => void} props.onClose
 */
export default function LegalReadModal({ open, ...props }) {
  // Her açılışta yeniden kurulur: "sonuna kadar okundu" durumu önceki açılıştan taşınmaz.
  return open ? <LegalReadDialog {...props} /> : null;
}

function LegalReadDialog({ title, documents, onAccept, onClose }) {
  const scrollRef = useRef(null);
  const [reachedEnd, setReachedEnd] = useState(false);

  const checkEnd = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    if (el.scrollTop + el.clientHeight >= el.scrollHeight - 12) setReachedEnd(true);
  }, []);

  useEffect(() => {
    // Metin pencereye sığıyorsa kaydırmaya gerek yok.
    const frame = requestAnimationFrame(checkEnd);
    const onKey = (event) => event.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [checkEnd, onClose]);

  return (
    <div
      className="fixed inset-0 z-[1700] flex items-center justify-center bg-black/50 p-3"
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="legal-read-title"
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
      >
        <header className="flex items-start justify-between gap-3 bg-th-brand-dark px-5 py-4 text-white">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-th-accent-light">{company.name}</p>
            <h2 id="legal-read-title" className="mt-1 text-lg font-bold">
              {title}
            </h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Kapat" className="rounded-lg p-1 text-[#C5DFCE] hover:text-white">
            <span className="material-symbols-outlined">close</span>
          </button>
        </header>

        <div ref={scrollRef} onScroll={checkEnd} className="flex-1 space-y-6 overflow-y-auto px-5 py-5" tabIndex={0}>
          {documents.map(({ path, sections }) => {
            const page = legalPages[path];
            if (!page) return null;
            const list = sections ? page.sections.filter(([heading]) => sections(heading)) : page.sections;
            return (
              <article key={path} className="space-y-4">
                <div>
                  <h3 className="text-base font-bold text-th-brand-dark">{page.title}</h3>
                  {!sections && <p className="mt-1 text-sm text-th-muted-strong">{page.intro}</p>}
                </div>
                {list.map(([heading, content]) => (
                  <section key={heading}>
                    <h4 className="border-l-4 border-th-accent-light pl-3 text-sm font-bold text-th-brand-dark">{heading}</h4>
                    <p className="mt-1.5 break-words text-sm leading-6 text-th-muted-strong">{content}</p>
                  </section>
                ))}
              </article>
            );
          })}
        </div>

        <footer className="border-t border-th-line px-5 py-4">
          {!reachedEnd && (
            <p className="mb-2 text-xs text-[#5B635D]">Onaylamak için metni sonuna kadar okuyun.</p>
          )}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-th-line px-4 py-2.5 text-sm font-semibold text-th-muted-strong hover:bg-[#F1F4F2]"
            >
              Vazgeç
            </button>
            <button
              type="button"
              disabled={!reachedEnd}
              onClick={onAccept}
              className="rounded-xl bg-th-brand-dark px-4 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Okudum, anladım, kabul ediyorum
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
