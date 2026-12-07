import { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';

import { company, legalPages as pages } from './legalDocuments.js';

export default function LegalPage() {
  const { pathname } = useLocation();
  const page = pages[pathname.replace(/\/$/, '')];

  useEffect(() => {
    if (!page) return;

    const previousTitle = document.title;
    document.title = `${page.title} | Şükran App`;
    window.scrollTo({ top: 0, behavior: 'instant' });

    return () => {
      document.title = previousTitle;
    };
  }, [page]);

  if (!page) return null;

  return (
    <div className="bg-th-bg px-4 py-8 sm:py-14">
      <article className="mx-auto max-w-4xl overflow-hidden rounded-2xl border border-th-line bg-white shadow-sm">
        <header className="bg-th-brand-dark px-5 py-7 text-white sm:px-9">
          <p className="text-xs font-bold uppercase tracking-widest text-th-accent-light">
            Şükran App · Hukuki Bilgiler
          </p>
          <h1 className="mt-2 break-words text-2xl font-bold sm:text-3xl">
            {page.title}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#C5DFCE]">
            {page.intro}
          </p>
        </header>

        <div className="space-y-6 px-5 py-6 sm:px-9 sm:py-8">
          <div className="rounded-xl border border-th-line bg-th-bg p-4 text-sm leading-7 text-th-muted-strong">
  <p className="font-bold text-th-brand-dark">{company.name}</p>
  <address className="not-italic">{company.address}</address>
</div>

          {page.sections.map(([heading, content]) => (
            <section key={heading}>
              <h2 className="border-l-4 border-th-accent-light pl-3 text-lg font-bold text-th-brand-dark">
                {heading}
              </h2>
              <p className="mt-2 break-words text-sm leading-7 text-th-muted-strong">
                {content}
              </p>
            </section>
          ))}

          <nav aria-label="İlgili bağlantılar" className="flex flex-wrap gap-2 border-t border-th-line pt-5">
            <Link to="/" className="public-button public-button--primary">
              Ana Sayfaya Dön
            </Link>
            <Link to="/iletisim" className="public-button public-button--outline">
              İletişim
            </Link>
            {pathname === '/mesafeli-satis-sozlesmesi' && (
              <Link to="/iptal-ve-iade-politikasi" className="public-button public-button--outline">
                İptal ve İade Politikası
              </Link>
            )}
          </nav>
        </div>
      </article>
    </div>
  );
}