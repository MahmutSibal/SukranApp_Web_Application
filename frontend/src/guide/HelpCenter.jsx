import { useCallback, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { ROLE_LABEL } from '../api/roles.js';
import { ROLE_GUIDES, findPageGuide, guidesForRole } from './guideContent.js';
import { useSiteDesign } from '../siteDesign/context.js';
import { isCookieBannerOpen, onCookieBannerChange } from '../privacy/cookieConsent.js';
import { useTx } from '../i18n/useTx.js';

/**
 * Etkileşimli kullanım kılavuzu. Uygulamanın her sayfasında bir "?" düğmesi gösterir:
 * - Çekmece: bu sayfanın amacı, adım adım kullanımı, ipuçları; rolün yapabildikleri ve
 *   rolün diğer sayfalarına bağlantılar; bütün konularda arama.
 * - Tur: ekrandaki gerçek öğeleri sırayla vurgulayıp açıklar (öğe bulunamazsa ortada gösterir).
 * - İlk ziyaret: her sayfa için bir kez küçük bir "nasıl kullanılır?" ipucu.
 * İçerik guideContent.js'tedir; yeni sayfa eklendiğinde oraya bir kayıt eklemek yeter.
 */

const SEEN_KEY = 'sukran_guide_seen';

function loadSeen() {
  try {
    return new Set(JSON.parse(localStorage.getItem(SEEN_KEY) ?? '[]'));
  } catch {
    return new Set();
  }
}

function markSeen(id) {
  try {
    const seen = loadSeen();
    seen.add(id);
    localStorage.setItem(SEEN_KEY, JSON.stringify([...seen]));
  } catch {
    // Depolama kapalıysa ipucu her ziyarette bir kez görünür; zararsız.
  }
}

/**
 * Tur adımının hedef öğesini bulur. "text:Kategori Ekle" biçimi, metni içeren görünür
 * düğme/bağlantıyı seçer (sayfa koduna ek işaret koymadan çalışsın diye); diğerleri CSS seçicisidir.
 */
function resolveTarget(selector) {
  if (!selector) return null;
  if (selector.startsWith('text:')) {
    const wanted = selector.slice(5).trim().toLocaleLowerCase('tr-TR');
    const candidates = document.querySelectorAll('button, a, [role="button"], h1, h2, h3, label, th');
    for (const element of candidates) {
      if (element.closest('[data-help-center]')) continue;
      const text = (element.textContent ?? '').trim().toLocaleLowerCase('tr-TR');
      if (text.includes(wanted) && element.getClientRects().length > 0) return element;
    }
    return null;
  }
  const elements = document.querySelectorAll(selector);
  for (const element of elements) {
    if (!element.closest('[data-help-center]') && element.getClientRects().length > 0) return element;
  }
  return null;
}

function Tour({ steps, onClose }) {
  const [index, setIndex] = useState(0);
  const [rect, setRect] = useState(null);
  const step = steps[index];

  const measure = useCallback(() => {
    const target = resolveTarget(step?.selector);
    if (target) target.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'smooth' });
    // Kaydırma bitince ölç (öğe yoksa kart ortada gösterilir).
    return window.setTimeout(() => {
      if (!target) {
        setRect(null);
        return;
      }
      const box = target.getBoundingClientRect();
      setRect({ top: box.top, left: box.left, width: box.width, height: box.height });
    }, target ? 250 : 0);
  }, [step]);

  useLayoutEffect(() => {
    const timer = measure();
    return () => window.clearTimeout(timer);
  }, [measure]);

  useEffect(() => {
    const onResize = () => measure();
    const onKey = (event) => {
      if (event.key === 'Escape') onClose();
      if (event.key === 'ArrowRight') setIndex((value) => Math.min(value + 1, steps.length - 1));
      if (event.key === 'ArrowLeft') setIndex((value) => Math.max(value - 1, 0));
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKey);
    };
  }, [measure, onClose, steps.length]);

  if (!step) return null;

  const padding = 6;
  const viewportWidth = window.innerWidth;
  const viewportHeight = window.innerHeight;
  const cardWidth = Math.min(340, viewportWidth - 24);
  let cardStyle;
  if (rect) {
    const below = rect.top + rect.height + padding + 12;
    const fitsBelow = below + 200 < viewportHeight;
    const top = fitsBelow ? below : Math.max(12, rect.top - padding - 12 - 200);
    const left = Math.min(Math.max(12, rect.left), viewportWidth - cardWidth - 12);
    cardStyle = { top, left, width: cardWidth };
  } else {
    cardStyle = { top: '50%', left: '50%', width: cardWidth, transform: 'translate(-50%, -50%)' };
  }

  const isLast = index === steps.length - 1;

  return (
    <div data-help-center className="fixed inset-0 z-[2000]" role="dialog" aria-modal="true" aria-label="Sayfa turu">
      {rect ? (
        <div
          className="fixed rounded-lg pointer-events-none transition-all duration-200"
          style={{
            top: rect.top - padding,
            left: rect.left - padding,
            width: rect.width + padding * 2,
            height: rect.height + padding * 2,
            boxShadow: '0 0 0 9999px rgba(15, 23, 42, 0.6)',
            outline: '3px solid #fbbf24',
          }}
        />
      ) : (
        <div className="fixed inset-0 bg-slate-900/60" />
      )}

      <div className="fixed bg-white text-slate-900 rounded-xl shadow-2xl p-4 flex flex-col gap-3" style={cardStyle}>
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-amber-700">
            Tur · {index + 1}/{steps.length}
          </span>
          <button type="button" onClick={onClose} className="text-slate-500 hover:text-slate-900" aria-label="Turu kapat">
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>
        <h4 className="font-semibold text-[16px] leading-snug">{step.title}</h4>
        <p className="text-[14px] leading-relaxed text-slate-700">{step.body}</p>
        {!rect && step.selector && (
          <p className="text-[12px] text-slate-500">Bu öğe şu an ekranda görünmüyor (ör. liste boş ya da menü kapalı).</p>
        )}
        <div className="flex items-center justify-between gap-2 pt-1">
          <button
            type="button"
            onClick={() => setIndex((value) => Math.max(value - 1, 0))}
            disabled={index === 0}
            className="px-3 py-1.5 rounded-md border border-slate-300 text-[13px] disabled:opacity-40"
          >
            Geri
          </button>
          <button
            type="button"
            onClick={() => (isLast ? onClose() : setIndex((value) => value + 1))}
            className="px-4 py-1.5 rounded-md bg-th-brand text-white text-[13px] font-semibold"
          >
            {isLast ? 'Turu bitir' : 'İleri'}
          </button>
        </div>
      </div>
    </div>
  );
}

function GuideSection({ guide, onStartTour }) {
  return (
    <div className="flex flex-col gap-4">
      <div>
        <h3 className="font-semibold text-[18px] text-slate-900">{guide.title}</h3>
        <p className="text-[14px] text-slate-600 mt-1 leading-relaxed">{guide.summary}</p>
      </div>

      {guide.tour?.length > 0 && (
        <button
          type="button"
          onClick={onStartTour}
          className="self-start inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-900 font-semibold text-[14px]"
        >
          <span className="material-symbols-outlined text-[20px]">tour</span>
          Bu sayfanın turunu başlat
        </button>
      )}

      {guide.steps?.length > 0 && (
        <div>
          <h4 className="font-semibold text-[14px] text-slate-900 mb-2">Nasıl kullanılır?</h4>
          <ol className="flex flex-col gap-2">
            {guide.steps.map((step, index) => (
              <li key={step} className="flex gap-3 text-[14px] text-slate-700 leading-relaxed">
                <span className="flex-none w-6 h-6 rounded-full bg-th-brand text-white text-[12px] font-semibold flex items-center justify-center">
                  {index + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </div>
      )}

      {guide.tips?.length > 0 && (
        <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-3">
          <h4 className="font-semibold text-[13px] text-emerald-900 mb-1 flex items-center gap-1">
            <span className="material-symbols-outlined text-[18px]">lightbulb</span>
            İpuçları
          </h4>
          <ul className="list-disc pl-5 flex flex-col gap-1 text-[13px] text-emerald-900 leading-relaxed">
            {guide.tips.map((tip) => (
              <li key={tip}>{tip}</li>
            ))}
          </ul>
        </div>
      )}

      {guide.faq?.length > 0 && (
        <div className="flex flex-col gap-2">
          <h4 className="font-semibold text-[14px] text-slate-900">Sık sorulanlar</h4>
          {guide.faq.map(([question, answer]) => (
            <details key={question} className="rounded-lg border border-slate-200 px-3 py-2 text-[13px]">
              <summary className="cursor-pointer font-medium text-slate-800">{question}</summary>
              <p className="mt-2 text-slate-600 leading-relaxed">{answer}</p>
            </details>
          ))}
        </div>
      )}
    </div>
  );
}

/** Tasarım önizlemesinde (iframe) ve Tasarım Stüdyosunda kılavuz gösterilmez. */
export default function HelpCenter() {
  const { isPreview } = useSiteDesign();
  const { pathname } = useLocation();
  if (isPreview || pathname.startsWith('/designer')) return null;
  return <HelpCenterInner />;
}

function HelpCenterInner() {
  const location = useLocation();
  const { user } = useAuth();
  const role = user?.role ?? null;
  const pageGuide = useMemo(() => findPageGuide(location.pathname, role), [location.pathname, role]);
  // Sayfa değişince iç durum (çekmece sekmesi, tur, ipucu) sıfırdan başlasın.
  return <HelpCenterForPage key={`${pageGuide?.id ?? 'none'}:${role ?? ''}`} pageGuide={pageGuide} role={role} />;
}

function HelpCenterForPage({ pageGuide, role }) {
  const roleGuide = role != null ? ROLE_GUIDES[role] : null;

  const [isOpen, setIsOpen] = useState(false);
  const [tab, setTab] = useState('page');
  const [search, setSearch] = useState('');
  const [selectedGuide, setSelectedGuide] = useState(null);
  const [tourSteps, setTourSteps] = useState(null);
  const [showHint, setShowHint] = useState(false);
  const tx = useTx();
  // Çerez bandı açıkken yardım düğmesi ve ipucu gizlenir (mobilde bandın üstüne biniyordu).
  const [cookieBanner, setCookieBanner] = useState(isCookieBannerOpen);
  useEffect(() => onCookieBannerChange(() => setCookieBanner(isCookieBannerOpen())), []);

  // İlk ziyarette kısa "nasıl kullanılır?" ipucu (sayfa başına bir kez).
  useEffect(() => {
    if (!pageGuide || loadSeen().has(pageGuide.id)) return undefined;
    const timer = window.setTimeout(() => setShowHint(true), 1200);
    return () => window.clearTimeout(timer);
  }, [pageGuide]);

  const dismissHint = () => {
    setShowHint(false);
    if (pageGuide) markSeen(pageGuide.id);
  };

  const openDrawer = () => {
    dismissHint();
    setIsOpen(true);
  };

  const startTour = (guide) => {
    setIsOpen(false);
    dismissHint();
    setTourSteps(guide.tour);
  };

  // Yalnızca bu kullanıcının rolüne ait konular (başka rollerin sayfaları hiç listelenmez).
  const visibleGuides = useMemo(() => guidesForRole(role), [role]);

  const searchResults = useMemo(() => {
    const query = search.trim().toLocaleLowerCase('tr-TR');
    if (!query) return [];
    return visibleGuides.filter((guide) =>
      [guide.title, guide.summary, ...(guide.steps ?? []), ...(guide.tips ?? []), ...(guide.faq ?? []).flat()]
        .join(' ')
        .toLocaleLowerCase('tr-TR')
        .includes(query),
    );
  }, [search, visibleGuides]);

  const shownGuide = selectedGuide ?? pageGuide;
  const placeLeft = pageGuide?.buttonPosition === 'left';
  // QR menüde alttaki sepet / Sepete Ekle çubuğunun üstünde durur, düğmeleri kapatmaz.
  const raised = location.pathname.startsWith('/menu/');

  return (
    <div data-help-center>
      {!tourSteps && (
        <div className={`fixed ${raised ? "bottom-24" : "bottom-5"} z-[1500] flex flex-col gap-2 ${placeLeft ? 'left-5 items-start' : 'right-5 items-end'} ${cookieBanner ? 'hidden' : ''}`}>
          {showHint && !isOpen && pageGuide && (
            <div className="max-w-[260px] bg-white text-slate-900 rounded-xl shadow-xl border border-slate-200 p-3 text-[13px] leading-snug">
              <p className="font-semibold">{tx(pageGuide.title)}</p>
              <p className="text-slate-600 mt-1">{tx('Bu sayfa nasıl kullanılır? Kılavuza ve etkileşimli tura göz atın.')}</p>
              <div className="flex gap-2 mt-2">
                <button type="button" onClick={openDrawer} className="px-3 py-1 rounded-md bg-th-brand text-white font-semibold">
                  {tx('Göster')}
                </button>
                <button type="button" onClick={dismissHint} className="px-3 py-1 rounded-md border border-slate-300">
                  {tx('Kapat')}
                </button>
              </div>
            </div>
          )}
          <button
            type="button"
            onClick={() => (isOpen ? setIsOpen(false) : openDrawer())}
            className="w-12 h-12 rounded-full bg-th-brand text-white shadow-lg hover:scale-105 transition-transform flex items-center justify-center"
            aria-label={tx('Kullanım kılavuzu')}
            title={tx('Kullanım kılavuzu')}
          >
            <span className="material-symbols-outlined text-[26px]">{isOpen ? 'close' : 'help'}</span>
          </button>
        </div>
      )}

      {isOpen && (
        <div className="fixed inset-0 z-[1600]">
          <button type="button" className="absolute inset-0 bg-slate-900/40" aria-label="Kılavuzu kapat" onClick={() => setIsOpen(false)} />
          <aside className="absolute right-0 top-0 h-full w-full max-w-[440px] bg-white shadow-2xl flex flex-col" role="dialog" aria-label="Kullanım kılavuzu">
            <div className="px-5 py-4 bg-th-brand text-white flex items-start justify-between gap-3">
              <div>
                <p className="text-[12px] opacity-80">Şükran App</p>
                <h2 className="font-semibold text-[18px]">Kullanım Kılavuzu</h2>
                {role != null && <p className="text-[12px] opacity-90 mt-0.5">Rolünüz: {ROLE_LABEL[role] ?? role}</p>}
              </div>
              <button type="button" onClick={() => setIsOpen(false)} aria-label="Kapat" className="opacity-90 hover:opacity-100">
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <div className="px-5 pt-3">
              <div className="relative">
                <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-[20px]">search</span>
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Kılavuzda ara (ör. QR kod, personel, iade)"
                  className="w-full pl-10 pr-3 py-2 rounded-lg border border-slate-300 text-[14px] outline-none focus:border-th-brand"
                />
              </div>
              {!search && (
                <div className="flex gap-1 mt-3 border-b border-slate-200">
                  {[
                    ['page', 'Bu sayfa'],
                    ...(roleGuide ? [['role', 'Rolüm ve sayfalarım']] : []),
                    ['all', 'Tüm konular'],
                  ].map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => {
                        setTab(key);
                        setSelectedGuide(null);
                      }}
                      className={`px-3 py-2 text-[13px] font-semibold border-b-2 -mb-px ${tab === key ? 'border-th-brand text-th-brand' : 'border-transparent text-slate-500'}`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-4">
              {search ? (
                searchResults.length === 0 ? (
                  <p className="text-[14px] text-slate-500">“{search}” için sonuç bulunamadı.</p>
                ) : (
                  <GuideList guides={searchResults} onSelect={(guide) => { setSelectedGuide(guide); setSearch(''); setTab('page'); }} />
                )
              ) : tab === 'role' && roleGuide ? (
                <div className="flex flex-col gap-4">
                  <div>
                    <h3 className="font-semibold text-[18px] text-slate-900">{roleGuide.title}</h3>
                    <p className="text-[14px] text-slate-600 mt-1 leading-relaxed">{roleGuide.summary}</p>
                  </div>
                  <ul className="list-disc pl-5 flex flex-col gap-1 text-[14px] text-slate-700">
                    {roleGuide.can.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                  {roleGuide.cannot?.length > 0 && (
                    <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 text-[13px] text-slate-600">
                      <p className="font-semibold text-slate-800 mb-1">Bu rol şunları yapamaz</p>
                      <ul className="list-disc pl-5 flex flex-col gap-1">
                        {roleGuide.cannot.map((item) => (
                          <li key={item}>{item}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  <div>
                    <h4 className="font-semibold text-[14px] text-slate-900 mb-2">Sayfalarınız</h4>
                    <GuideList guides={visibleGuides.filter((guide) => guide.roles?.includes(role))} onSelect={(guide) => { setSelectedGuide(guide); setTab('page'); }} showLinks />
                  </div>
                </div>
              ) : tab === 'all' ? (
                <GuideList guides={visibleGuides} onSelect={(guide) => { setSelectedGuide(guide); setTab('page'); }} />
              ) : shownGuide ? (
                <div className="flex flex-col gap-4">
                  {selectedGuide && selectedGuide !== pageGuide && (
                    <button type="button" onClick={() => setSelectedGuide(null)} className="self-start text-[13px] text-th-brand font-semibold inline-flex items-center gap-1">
                      <span className="material-symbols-outlined text-[18px]">arrow_back</span>
                      Bu sayfanın kılavuzuna dön
                    </button>
                  )}
                  <GuideSection
                    guide={shownGuide}
                    onStartTour={() => (shownGuide === pageGuide ? startTour(shownGuide) : undefined)}
                  />
                  {selectedGuide && selectedGuide !== pageGuide && selectedGuide.link && (
                    <Link to={selectedGuide.link} onClick={() => setIsOpen(false)} className="self-start px-4 py-2 rounded-lg border border-th-brand text-th-brand text-[14px] font-semibold">
                      Bu sayfaya git
                    </Link>
                  )}
                </div>
              ) : (
                <p className="text-[14px] text-slate-500">Bu sayfa için kılavuz yok. “Tüm konular” sekmesine göz atın.</p>
              )}
            </div>
          </aside>
        </div>
      )}

      {tourSteps && <Tour steps={tourSteps} onClose={() => setTourSteps(null)} />}
    </div>
  );
}

function GuideList({ guides, onSelect, showLinks = false }) {
  return (
    <ul className="flex flex-col gap-2">
      {guides.map((guide) => (
        <li key={guide.id}>
          <div className="w-full rounded-lg border border-slate-200 hover:border-th-brand p-3 flex items-start gap-3">
            <span className="material-symbols-outlined text-th-brand">{guide.icon ?? 'article'}</span>
            <button type="button" onClick={() => onSelect(guide)} className="flex-1 text-left">
              <p className="font-semibold text-[14px] text-slate-900">{guide.title}</p>
              <p className="text-[12px] text-slate-500 line-clamp-2">{guide.summary}</p>
            </button>
            {showLinks && guide.link && (
              <Link to={guide.link} className="text-[12px] text-th-brand font-semibold whitespace-nowrap">Git</Link>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}
