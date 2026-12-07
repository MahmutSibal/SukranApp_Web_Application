import { useState } from 'react';

import { BLOCK_LABELS } from './defaultDesign.js';
import SmartLink from './SmartLink.jsx';
import { isSafeImage } from './safeUrl.js';

/**
 * Tasarımcının sayfa blokları. Her blok düz metin içerir (HTML işlenmez); bağlantı ve
 * görseller SmartLink/isSafeImage ile tekrar süzülür. Renkler temadan (th-*) gelir.
 */

const ALIGN = { left: 'text-left items-start', center: 'text-center items-center', right: 'text-right items-end' };

const container = 'mx-auto w-full px-4 sm:px-8';
const containerStyle = { maxWidth: 'var(--t-content-width, 1280px)' };
const heading = { fontFamily: 'var(--t-heading-font)', fontWeight: 'var(--t-heading-weight, 700)' };
const buttonRadius = { borderRadius: 'var(--t-button-radius, 8px)' };

function Paragraphs({ text, className = '' }) {
  return String(text ?? '')
    .split(/\n{2,}/)
    .filter((part) => part.trim())
    .map((part, index) => (
      <p key={index} className={`whitespace-pre-line ${className}`}>
        {part}
      </p>
    ));
}

function Button({ label, link, variant = 'primary', dark = false }) {
  if (!label) return null;
  const styles = {
    primary: 'bg-th-accent text-th-brand-dark border-th-accent hover:brightness-105',
    secondary: dark
      ? 'bg-transparent text-white border-white/60 hover:bg-white/10'
      : 'bg-transparent text-th-brand border-th-brand hover:bg-th-brand/5',
    brand: 'bg-th-brand text-white border-th-brand hover:brightness-110',
  };
  return (
    <SmartLink
      link={link}
      style={buttonRadius}
      className={`inline-flex min-h-[48px] items-center justify-center border-2 px-6 py-3 text-sm font-semibold transition ${styles[variant] ?? styles.primary}`}
    >
      {label}
    </SmartLink>
  );
}

function HeroBlock({ block }) {
  const dark = block.tone !== 'light';
  const bg = isSafeImage(block.backgroundImage) ? block.backgroundImage : null;
  return (
    <section className={`relative overflow-hidden ${dark ? 'bg-th-brand-dark text-white' : 'bg-th-bg text-th-text'}`}>
      {bg && <img src={bg} alt="" className="absolute inset-0 h-full w-full object-cover" />}
      {bg && <div className={`absolute inset-0 ${dark ? 'bg-th-brand-dark/80' : 'bg-white/75'}`} />}
      <div className={`${container} relative flex flex-col gap-5 py-20 sm:py-28 ${ALIGN[block.align] ?? ALIGN.center}`} style={containerStyle}>
        {block.eyebrow && (
          <span className="text-xs font-semibold uppercase tracking-[0.2em] text-th-accent">{block.eyebrow}</span>
        )}
        <h1 className="max-w-3xl text-4xl leading-tight sm:text-5xl" style={heading}>
          {block.title}
        </h1>
        {block.text && (
          <div className={`max-w-2xl space-y-3 text-lg ${dark ? 'text-white/80' : 'text-th-muted'}`}>
            <Paragraphs text={block.text} />
          </div>
        )}
        <div className="flex flex-wrap gap-3 pt-2">
          <Button label={block.buttonLabel} link={block.buttonLink} />
          <Button label={block.secondaryLabel} link={block.secondaryLink} variant="secondary" dark={dark} />
        </div>
      </div>
    </section>
  );
}

function HeadingBlock({ block }) {
  return (
    <div className={`${container} flex flex-col gap-3 py-10 ${ALIGN[block.align] ?? ALIGN.center}`} style={containerStyle}>
      <h2 className="text-3xl text-th-text sm:text-4xl" style={heading}>
        {block.title}
      </h2>
      {block.subtitle && <p className="max-w-2xl text-lg text-th-muted">{block.subtitle}</p>}
    </div>
  );
}

function TextBlock({ block }) {
  return (
    <div className={`${container} py-6`} style={containerStyle}>
      <div className={`mx-auto max-w-3xl space-y-4 text-base leading-7 text-th-text ${ALIGN[block.align]?.split(' ')[0] ?? ''}`}>
        <Paragraphs text={block.text} />
      </div>
    </div>
  );
}

function ImageBlock({ block }) {
  if (!isSafeImage(block.src)) return null;
  const width = { full: 'max-w-none', wide: 'max-w-5xl', narrow: 'max-w-2xl' }[block.width] ?? 'max-w-5xl';
  return (
    <figure className={`${container} py-6`} style={containerStyle}>
      <img
        src={block.src}
        alt={block.alt ?? ''}
        loading="lazy"
        className={`mx-auto w-full ${width} ${block.rounded ? 'rounded-2xl' : ''} object-cover shadow-sm`}
      />
      {block.caption && <figcaption className="mt-3 text-center text-sm text-th-muted">{block.caption}</figcaption>}
    </figure>
  );
}

function ImageTextBlock({ block }) {
  const image = isSafeImage(block.src) ? block.src : null;
  return (
    <div className={`${container} grid items-center gap-10 py-12 md:grid-cols-2`} style={containerStyle}>
      <div className={block.imageRight ? 'md:order-2' : ''}>
        {image ? (
          <img src={image} alt={block.alt ?? ''} loading="lazy" className="w-full rounded-2xl object-cover shadow-md" />
        ) : (
          <div className="flex aspect-[4/3] items-center justify-center rounded-2xl bg-th-line/60 text-th-muted">
            <span className="material-symbols-outlined text-5xl">image</span>
          </div>
        )}
      </div>
      <div className="flex flex-col items-start gap-4">
        <h2 className="text-3xl text-th-text" style={heading}>
          {block.title}
        </h2>
        <div className="space-y-3 text-th-muted">
          <Paragraphs text={block.text} />
        </div>
        <Button label={block.buttonLabel} link={block.buttonLink} variant="brand" />
      </div>
    </div>
  );
}

function FeaturesBlock({ block }) {
  const cols = { 2: 'md:grid-cols-2', 3: 'md:grid-cols-3', 4: 'md:grid-cols-2 lg:grid-cols-4' }[block.columns] ?? 'md:grid-cols-3';
  return (
    <div className={`${container} py-12`} style={containerStyle}>
      {block.title && (
        <h2 className="mb-8 text-center text-3xl text-th-text" style={heading}>
          {block.title}
        </h2>
      )}
      <div className={`grid gap-5 ${cols}`}>
        {(block.items ?? []).map((item, index) => (
          <article key={index} className="rounded-2xl border border-th-line bg-th-surface p-6 shadow-sm">
            {item.icon && (
              <span className="material-symbols-outlined mb-4 inline-flex h-12 w-12 items-center justify-center rounded-xl bg-th-brand/10 text-th-brand">
                {item.icon}
              </span>
            )}
            <h3 className="mb-2 text-lg text-th-text" style={heading}>
              {item.title}
            </h3>
            <p className="text-sm leading-6 text-th-muted">{item.text}</p>
          </article>
        ))}
      </div>
    </div>
  );
}

const STAT_COLS = { 1: 'md:grid-cols-1', 2: 'md:grid-cols-2', 3: 'md:grid-cols-3', 4: 'md:grid-cols-4' };

function StatsBlock({ block }) {
  return (
    <div className="bg-th-brand py-12 text-white">
      <div className={`${container} grid grid-cols-2 gap-6 ${STAT_COLS[Math.min(4, (block.items ?? []).length || 1)]}`} style={containerStyle}>
        {(block.items ?? []).map((item, index) => (
          <div key={index} className="text-center">
            <strong className="block text-3xl text-th-accent sm:text-4xl" style={heading}>
              {item.value}
            </strong>
            <span className="mt-1 block text-sm text-white/75">{item.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function CtaBlock({ block }) {
  return (
    <div className={`${container} py-12`} style={containerStyle}>
      <div className="flex flex-col items-center gap-4 rounded-3xl bg-th-brand-dark px-6 py-14 text-center text-white">
        <h2 className="max-w-2xl text-3xl sm:text-4xl" style={heading}>
          {block.title}
        </h2>
        {block.text && <p className="max-w-xl text-white/75">{block.text}</p>}
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <Button label={block.buttonLabel} link={block.buttonLink} />
          <Button label={block.secondaryLabel} link={block.secondaryLink} variant="secondary" dark />
        </div>
      </div>
    </div>
  );
}

function FaqBlock({ block }) {
  const [open, setOpen] = useState(0);
  return (
    <div className={`${container} py-12`} style={containerStyle}>
      {block.title && (
        <h2 className="mb-8 text-center text-3xl text-th-text" style={heading}>
          {block.title}
        </h2>
      )}
      <div className="mx-auto max-w-3xl space-y-3">
        {(block.items ?? []).map((item, index) => (
          <div key={index} className="rounded-xl border border-th-line bg-th-surface">
            <button
              type="button"
              onClick={() => setOpen(open === index ? -1 : index)}
              aria-expanded={open === index}
              className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left font-semibold text-th-text"
            >
              <span>{item.question}</span>
              <span className={`material-symbols-outlined transition-transform ${open === index ? 'rotate-180' : ''}`}>
                expand_more
              </span>
            </button>
            {open === index && (
              <div className="space-y-2 px-5 pb-5 text-th-muted">
                <Paragraphs text={item.answer} />
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function QuoteBlock({ block }) {
  return (
    <div className={`${container} py-12`} style={containerStyle}>
      <blockquote className="mx-auto max-w-3xl border-l-4 border-th-accent pl-6">
        <span className="material-symbols-outlined mb-2 text-4xl text-th-accent">format_quote</span>
        <p className="text-xl italic leading-8 text-th-text">{block.text}</p>
        {(block.author || block.role) && (
          <footer className="mt-4 text-sm text-th-muted">
            <strong className="text-th-text">{block.author}</strong>
            {block.role && <span> · {block.role}</span>}
          </footer>
        )}
      </blockquote>
    </div>
  );
}

function ButtonsBlock({ block }) {
  const justify = { left: 'justify-start', center: 'justify-center', right: 'justify-end' }[block.align] ?? 'justify-center';
  return (
    <div className={`${container} flex flex-wrap gap-3 py-6 ${justify}`} style={containerStyle}>
      {(block.items ?? []).map((item, index) => (
        <Button
          key={index}
          label={item.label}
          link={item.link}
          variant={item.style === 'secondary' ? 'secondary' : item.style === 'brand' ? 'brand' : 'primary'}
        />
      ))}
    </div>
  );
}

function GalleryBlock({ block }) {
  const items = (block.items ?? []).filter((item) => isSafeImage(item.src));
  if (items.length === 0) return null;
  const cols = { 2: 'sm:grid-cols-2', 3: 'sm:grid-cols-3', 4: 'sm:grid-cols-2 lg:grid-cols-4' }[block.columns] ?? 'sm:grid-cols-3';
  return (
    <div className={`${container} grid grid-cols-1 gap-4 py-8 ${cols}`} style={containerStyle}>
      {items.map((item, index) => (
        <img key={index} src={item.src} alt={item.alt ?? ''} loading="lazy" className="aspect-[4/3] w-full rounded-xl object-cover" />
      ))}
    </div>
  );
}

/** Yalnızca YouTube: adres kimliğe çevrilir, gömme her zaman youtube-nocookie.com'dan yapılır. */
function youtubeId(src) {
  if (typeof src !== 'string') return null;
  const match = src.match(/^https:\/\/(?:www\.)?(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
  return match ? match[1] : null;
}

function VideoBlock({ block }) {
  const id = youtubeId(block.src);
  if (!id) return null;
  return (
    <div className={`${container} py-8`} style={containerStyle}>
      <div className="mx-auto aspect-video max-w-4xl overflow-hidden rounded-2xl bg-black shadow-lg">
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${id}`}
          title={block.title || 'Video'}
          className="h-full w-full"
          loading="lazy"
          allow="accelerometer; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
        />
      </div>
    </div>
  );
}

function SpacerBlock({ block }) {
  const size = Math.max(0, Math.min(200, Number(block.size) || 0));
  return <div style={{ height: size }} aria-hidden="true" />;
}

function DividerBlock() {
  return (
    <div className={`${container} py-4`} style={containerStyle}>
      <hr className="border-th-line" />
    </div>
  );
}

const RENDERERS = {
  hero: HeroBlock,
  heading: HeadingBlock,
  text: TextBlock,
  image: ImageBlock,
  imageText: ImageTextBlock,
  features: FeaturesBlock,
  stats: StatsBlock,
  cta: CtaBlock,
  faq: FaqBlock,
  quote: QuoteBlock,
  buttons: ButtonsBlock,
  gallery: GalleryBlock,
  video: VideoBlock,
  spacer: SpacerBlock,
  divider: DividerBlock,
};

/** scope: önizlemede seçme/sürükleme için liste kimliği (ör. "block:home", "block:page:kampanya"). */
export default function Blocks({ blocks, scope }) {
  return (
    <>
      {(blocks ?? []).map((block, index) => {
        const Renderer = RENDERERS[block?.type];
        if (!Renderer || block.hidden) return null;
        if (!scope) return <Renderer key={index} block={block} />;
        return (
          <div key={index} data-design-id={`${scope}:${index}`} data-design-label={BLOCK_LABELS[block.type] ?? block.type}>
            <Renderer block={block} />
          </div>
        );
      })}
    </>
  );
}
