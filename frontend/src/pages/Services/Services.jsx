// Vite derlemede dosyayı paketler; '/src/...' adresi canlıda çalışmaz.
import managementScreen from '../../assets/img/screen.webp';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import { subscriptionsApi } from '../../api/subscriptions.js';
import Blocks from '../../siteDesign/Blocks.jsx';
import SmartLink from '../../siteDesign/SmartLink.jsx';
import { useSiteDesign } from '../../siteDesign/context.js';
import { SERVICES_SECTIONS } from '../../siteDesign/pageDefaults.js';
import { isSafeImage } from '../../siteDesign/safeUrl.js';
import { lines, orderedSections } from '../../siteDesign/sections.js';
import useReveal from '../../siteDesign/useReveal.js';

import './Services.css';
import { useTx } from '../../i18n/useTx.js';

/**
 * Metinler, görseller, kartlar ve bölüm sırası Tasarımcı panelinden gelir (design.services).
 * Paket adı, fiyatı ve maddeleri SuperAdmin > Paketler'den yönetilir ve backend'den gelir.
 */
function Services() {
  const tx = useTx();
  const { design } = useSiteDesign();
  const page = design.services;
  const { hero, divider, management, process, pricing } = page;
  const img = (src, fallback) => (isSafeImage(src) ? src : fallback);
  const [isYearly, setIsYearly] = useState(false);

  // Paketler ve fiyatlar SUNUCUDAN gelir; bu sayfada sabit fiyat tutulmaz.
  const [plans, setPlans] = useState([]);
  const [plansError, setPlansError] = useState('');

  useEffect(() => {
    let cancelled = false;

    subscriptionsApi
      .getPlans()
      .then((data) => {
        if (!cancelled) setPlans(Array.isArray(data) ? data : []);
      })
      .catch(() => {
        if (!cancelled) setPlansError("Paket bilgileri şu anda yüklenemedi. Lütfen sayfayı yenileyin.");
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // Paket kartları API'den SONRADAN gelir; tasarım önizlemesinde kartlar da değişebilir.
  useReveal('.services-page', [plans, page]);

  // Tutarlar backend'den KURUS cinsinden gelir; burada yalnizca bicimlendirilir.
  const formatPrice = (kurus) =>
    new Intl.NumberFormat('tr-TR').format(Math.round(kurus / 100));

  const sections = {
    hero: (
      <section className="services-hero">
        <img
          src={img(hero.backgroundImage, '/images/hizmetler-restoran.jpg')}
          alt=""
          className="services-hero__background"
        />

        <div
          className="services-hero__overlay"
          style={{ opacity: Math.max(0, Math.min(100, Number(hero.overlayOpacity ?? 100))) / 100 }}
        />

        <div className="services-hero__container">
          <div className="services-hero__content" data-reveal>
            {hero.eyebrow && (
              <div className="services-eyebrow">
                <span />
                <strong>{hero.eyebrow}</strong>
              </div>
            )}

            <h1 className="services-hero__title">
              {hero.titleBefore}
              {hero.titleAccent && <span> {hero.titleAccent} </span>}
              {hero.titleAfter}
            </h1>

            {hero.description && <p className="services-hero__description">{hero.description}</p>}

            <div className="services-hero__actions">
              {hero.primaryLabel && (
                <SmartLink link={hero.primaryLink} className="services-button services-button--brass">
                  {hero.primaryLabel}
                </SmartLink>
              )}

              {hero.secondaryLabel && (
                <SmartLink link={hero.secondaryLink} className="services-button services-button--light-outline">
                  {hero.secondaryLabel}
                </SmartLink>
              )}
            </div>

            <div className="services-hero__tags">
              {(hero.tags ?? []).filter((tag) => tag?.text).map((tag, index) => (
                <span key={`${index}-${tag.text}`}>{tag.text}</span>
              ))}
            </div>
          </div>

          <div className="services-hero__visual" data-reveal>
            <div className="services-hero__visual-glow" />

            <div className="services-hero__visual-frame">
              <div className="services-hero__visual-frame-border" />

              <img src={img(hero.visualImage, '/sukranapp.webp?v=3')} alt={hero.visualAlt || ''} />
            </div>
          </div>
        </div>

        <div className="services-hero__bottom-accent" />
      </section>
    ),

    divider: (
      <div className="services-divider">
        <span />
        <span className="material-symbols-outlined">{divider.icon || 'restaurant_menu'}</span>
        <span />
      </div>
    ),

    management: (
      <section id="yonetim-merkezi" className="services-management">
        <div className="services-container">
          <div className="services-section-heading services-section-heading--light" data-reveal>
            {management.eyebrow && <span className="services-section-heading__eyebrow">{management.eyebrow}</span>}

            <h2>
              {management.title}
              {management.titleAccent && <span> {management.titleAccent}</span>}
            </h2>

            {management.description && <p>{management.description}</p>}
          </div>

          <div className="services-management__visual" data-reveal>
            <div className="services-management__glow" />

            <div className="services-management__image-frame">
              <img src={img(management.screenImage, managementScreen)} alt={tx("Yönetim paneli ekranı")} />
            </div>

            {(management.stats ?? []).slice(0, 3).map((stat, index) => (
              <div
                key={`stat-${index}`}
                className={`services-management__stat services-management__stat--${['revenue', 'orders', 'tables'][index]}`}
              >
                <small>{stat.label}</small>
                <strong>{stat.value}</strong>
              </div>
            ))}
          </div>

          <div className="services-management__features">
            {(management.items ?? []).filter((item) => item?.title).map((item, index) => (
              <article className="services-management__feature" key={`${index}-${item.title}`} data-reveal>
                <span className="material-symbols-outlined">{item.icon}</span>
                <h3>{item.title}</h3>
                <p>{item.text}</p>
              </article>
            ))}
          </div>

          <div className="services-management__actions">
            {management.primaryLabel && (
              <SmartLink link={management.primaryLink} className="services-button services-button--brass">
                {management.primaryLabel}
              </SmartLink>
            )}

            {management.secondaryLabel && (
              <SmartLink link={management.secondaryLink} className="services-button services-button--light-outline">
                {management.secondaryLabel}
              </SmartLink>
            )}
          </div>
        </div>
      </section>
    ),

    process: (
      <section className="services-process">
        <div className="services-container">
          <div className="services-section-heading" data-reveal>
            {process.eyebrow && <span className="services-section-heading__eyebrow">{process.eyebrow}</span>}
            <h2>{process.title}</h2>
            {process.description && <p>{process.description}</p>}
          </div>

          <div className="services-process__wrapper">
            <div className="services-process__line" />

            <div className="services-process__grid">
              {(process.steps ?? []).filter((step) => step?.title).map((step, index) => (
                <article className="services-process__card" key={`${index}-${step.title}`} data-reveal>
                  <span className="services-process__number">{step.number}</span>

                  <span className="material-symbols-outlined services-process__icon">{step.icon}</span>

                  <span className="services-process__eyebrow">{step.eyebrow}</span>

                  <h3>{step.title}</h3>

                  <p>{step.text}</p>

                  <ul>
                    {lines(step.benefits).map((benefit) => (
                      <li key={benefit}>
                        <span className="material-symbols-outlined">check</span>
                        {benefit}
                      </li>
                    ))}
                  </ul>
                </article>
              ))}
            </div>
          </div>
        </div>
      </section>
    ),

    pricing: (
        <section className="services-pricing">
          <div className="services-container">
            <div
              className="services-section-heading"
              data-reveal
            >
              {pricing.eyebrow && <span className="services-section-heading__eyebrow">{pricing.eyebrow}</span>}

              <h2>{pricing.title}</h2>

              {pricing.description && <p>{pricing.description}</p>}

              <div className="services-billing">
                <span
                  className={
                    !isYearly
                      ? 'services-billing__label services-billing__label--active'
                      : 'services-billing__label'
                  }
                >
                  {pricing.monthlyLabel || tx("Aylık")}
                </span>

                <button
                  type="button"
                  className={`services-billing__switch ${
                    isYearly
                      ? 'services-billing__switch--active'
                      : ''
                  }`}
                  onClick={() => {
                    setIsYearly((currentValue) => !currentValue);
                  }}
                  aria-label={tx("Faturalandırma dönemini değiştir")}
                  aria-pressed={isYearly}
                >
                  <span />
                </button>

                <span
                  className={
                    isYearly
                      ? 'services-billing__label services-billing__label--active'
                      : 'services-billing__label'
                  }
                >
                  {pricing.yearlyLabel || tx("Yıllık")}
                </span>

                <strong className="services-billing__discount">
                  {tx('%{p} İndirim', { p: plans[0]?.annualDiscountPercent ?? 10 })}
                </strong>
              </div>
            </div>

            <div className="services-pricing__grid">
              {plansError && (
                <p className="services-price-card__description">{tx(plansError)}</p>
              )}

              {plans.map((plan) => {
                const featured = Boolean(plan.isHighlighted);
                const buttonText = plan.isQuoteOnly ? pricing.quoteLabel || tx("İletişime Geç") : pricing.startLabel || tx("Hemen Başla");
                const total = isYearly ? plan.annualTotal : plan.monthlyTotal;

                return (
                  <article
                    className={`services-price-card ${
                      featured
                        ? 'services-price-card--featured'
                        : ''
                    }`}
                    key={plan.code}
                    data-reveal
                  >
                    {featured && (
                      <span className="services-price-card__popular">
                        {pricing.popularLabel || tx("En Çok Tercih Edilen")}
                      </span>
                    )}

                    {/* Paket adı İngilizce ürün adıdır; lang="en" olmadan
                        text-transform: uppercase "BUSİNESS" üretir. */}
                    <h3 lang="en">{tx(plan.displayName)}</h3>

                    <p className="services-price-card__description">
                      {tx(plan.summary)}
                    </p>

                    <div className="services-price-card__price">
                      {plan.isQuoteOnly ? (
                        <strong>{tx("Özel Teklif")}</strong>
                      ) : (
                        <>
                          <strong>₺{formatPrice(total)}</strong>
                          <span>{isYearly ? tx("/yıl") : tx("/ay")}</span>
                        </>
                      )}
                    </div>

                    {isYearly && !plan.isQuoteOnly && plan.annualSavings > 0 && (
                      <small className="services-price-card__yearly-note">
                        <s>₺{formatPrice(plan.annualListTotal)}</s> · ₺{formatPrice(plan.annualSavings)} {tx('kazanç')}
                      </small>
                    )}

                    {!isYearly && !plan.isQuoteOnly && plan.discountPercent > 0 && (
                      <small className="services-price-card__yearly-note">
                        <s>₺{formatPrice(plan.monthlyListTotal)}</s> · {tx('%{p} kampanya indirimi', { p: plan.discountPercent })}
                      </small>
                    )}

                    <ul className="services-price-card__features">
                      {[...(plan.bullets ?? []).filter(item => plan.plan !== 5 || !item.includes('Gold paketteki her şey')), ...(plan.plan === 4 ? ['SmartMap ve Şükran Live'] : [])].map((feature) => (
                        <li key={feature}>
                          <span className="material-symbols-outlined">
                            check
                          </span>

                          {tx(feature)}
                        </li>
                      ))}
                    </ul>

                    <Link
                      to={plan.isQuoteOnly ? '/iletisim' : '/kayit-ol'}
                      className={`services-button services-price-card__button ${
                        featured
                          ? 'services-button--brass'
                          : 'services-button--dark-outline'
                      }`}
                    >
                      {buttonText}
                    </Link>
                  </article>
                );
              })}
            </div>
          </div>
        </section>
    ),
  };

  return (
    <div className="services-page">
      {orderedSections(sections, page, SERVICES_SECTIONS, 'services')}
      <Blocks blocks={page.extraBlocks} scope="block:services" />
    </div>
  );
}

export default Services;
