import { useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';

import Blocks from '../../siteDesign/Blocks.jsx';
import { useSiteDesign } from '../../siteDesign/context.js';

/** Tasarımcının oluşturduğu sayfa: /sayfa/{slug}. Yayında olmayan sayfa yalnızca önizlemede görünür. */
export default function CustomPage() {
  const { slug } = useParams();
  const { design, isPreview } = useSiteDesign();
  const page = (design.pages ?? []).find((item) => item.slug === slug && (item.published || isPreview));

  useEffect(() => {
    if (!page) return undefined;
    const previousTitle = document.title;
    document.title = page.seoTitle || `${page.title} | ${design.site.name}`;
    let meta = document.querySelector('meta[name="description"]');
    const previousDescription = meta?.getAttribute('content');
    if (page.seoDescription) {
      if (!meta) {
        meta = document.createElement('meta');
        meta.setAttribute('name', 'description');
        document.head.appendChild(meta);
      }
      meta.setAttribute('content', page.seoDescription);
    }
    return () => {
      document.title = previousTitle;
      if (meta && previousDescription != null) meta.setAttribute('content', previousDescription);
    };
  }, [page, design.site.name]);

  if (!page) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center gap-4 px-4 text-center">
        <span className="material-symbols-outlined text-5xl text-th-muted">link_off</span>
        <h1 className="text-2xl font-semibold text-th-text">Sayfa bulunamadı</h1>
        <p className="text-th-muted">Aradığınız sayfa kaldırılmış veya henüz yayınlanmamış olabilir.</p>
        <Link to="/" className="rounded-lg bg-th-brand px-5 py-3 text-sm font-semibold text-white">
          Ana sayfaya dön
        </Link>
      </div>
    );
  }

  return (
    <div className="bg-th-bg pb-10" style={{ fontFamily: 'var(--t-body-font)' }}>
      <Blocks blocks={page.blocks} scope={`block:page:${page.slug}`} />
    </div>
  );
}
