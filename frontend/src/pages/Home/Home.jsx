import { cloneElement, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import { subscriptionsApi } from '../../api/subscriptions.js';
import Blocks from '../../siteDesign/Blocks.jsx';
import SmartLink from '../../siteDesign/SmartLink.jsx';
import { isSafeImage } from '../../siteDesign/safeUrl.js';
import { useSiteDesign } from '../../siteDesign/context.js';
import { HOME_SECTIONS } from '../../siteDesign/defaultDesign.js';
import './Home.css';
import { useTx } from '../../i18n/useTx.js';

/**
 * Paket adı, açıklaması, fiyatı, indirimi, kart maddeleri ve "öne çıkan" işareti
 * SuperAdmin > Paketler'den yönetilir ve backend'den gelir (GET /api/subscriptions/plans).
 * Burada yalnızca buton metinleri durur; anahtar backend'in "code" alanıdır.
 */
const planButtonText = {
  pro: 'Hemen Başla',
  enterprise: 'İletişime Geç',
};

/** Enterprise "İletişime Geç" butonunun yönlendirileceği WhatsApp hattı. */
const ENTERPRISE_WHATSAPP = import.meta.env.VITE_ENTERPRISE_WHATSAPP ?? '';

function Home() {
  const tx = useTx();
  const { design } = useSiteDesign();
  const home = design.home;
  const { hero, divider, features, unique, platform, pricing, faq, finalCta } = home;
  const faqItems = faq.items ?? [];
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
        // Fiyatları uydurmak yerine boş bırakıyoruz: yanlış fiyat göstermek,
        // hiç göstermemekten kötüdür.
        if (!cancelled) setPlansError("Paket bilgileri şu anda yüklenemedi. Lütfen sayfayı yenileyin.");
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // WhatsApp numarası tanımlı değilse iletişim sayfasına düşülür.
  const enterpriseContactHref = ENTERPRISE_WHATSAPP
    ? `https://wa.me/${ENTERPRISE_WHATSAPP.replace(/\D/g, '')}?text=${encodeURIComponent(
        tx("Merhaba, Şükran App Kurumsal paketi hakkında bilgi almak istiyorum."),
      )}`
    : '/iletisim';
  const [activeFaqId, setActiveFaqId] = useState(0);

  useEffect(() => {
    const revealElements =
      document.querySelectorAll('[data-reveal]');

    if (!('IntersectionObserver' in window)) {
      revealElements.forEach((element) => {
        element.classList.add('is-visible');
      });

      return undefined;
    }

    const revealObserver = new IntersectionObserver(
      (entries, observer) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) {
            return;
          }

          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        });
      },
      {
        threshold: 0.12,
      },
    );

    revealElements.forEach((element) => {
      revealObserver.observe(element);
    });

    return () => {
      revealObserver.disconnect();
    };
    // Paket kartları API'den SONRADAN geliyor. Bağımlılık boş bırakılırsa gözlemci
    // yalnızca ilk render'da kurulur, sonradan eklenen kartlar hiç gözlenmez ve
    // opacity:0 ile görünmez kalır (fiyat bölümü boş görünüyordu).
  }, [plans, home]);

  const handleScrollToPricing = () => {
    const pricingSection =
      document.getElementById('paketler');

    pricingSection?.scrollIntoView({
      behavior: 'smooth',
      block: 'start',
    });
  };

  const handleToggleFaq = (faqId) => {
    setActiveFaqId((currentFaqId) =>
      currentFaqId === faqId ? null : faqId,
    );
  };

  // Kurus -> "1.900" bicimi. Tutarlar backend'den kurus cinsinden gelir.
  const formatPrice = (kurus) =>
    new Intl.NumberFormat('tr-TR').format(Math.round(kurus / 100));

  /** Kart uzerinde gosterilecek tutar; hesap backend'de yapilmistir. */
  const displayedTotal = (plan) => (isYearly ? plan.annualTotal : plan.monthlyTotal);

  const heroSection = (
    <section className="home-hero" key="hero">
      <img src={img(hero.backgroundImage, '/images/ana-sayfa-restoran.webp')} alt="" className="home-hero__background" />
      <div className="home-hero__overlay" style={{ opacity: Math.max(0, Math.min(100, Number(hero.overlayOpacity ?? 80))) / 80 }} />

      <div className="home-hero__container">
        <div className="home-hero__content" data-reveal>
          {hero.eyebrow && <span className="home-eyebrow home-eyebrow--light">{hero.eyebrow}</span>}

          <h1 className="home-hero__title">
            {hero.title}
            {hero.titleHighlight && <span> {hero.titleHighlight}</span>}
          </h1>

          <p className="home-hero__description">{hero.description}</p>

          <div className="home-hero__actions">
            {hero.primaryLabel && (
              <SmartLink link={hero.primaryLink} className="home-button home-button--brass">
                {hero.primaryLabel}
              </SmartLink>
            )}
            {hero.secondaryLabel &&
              (hero.secondaryLink === '#paketler' ? (
                <button type="button" className="home-button home-button--outline-light" onClick={handleScrollToPricing}>
                  {hero.secondaryLabel}
                </button>
              ) : (
                <SmartLink link={hero.secondaryLink} className="home-button home-button--outline-light">
                  {hero.secondaryLabel}
                </SmartLink>
              ))}
          </div>

          {(hero.trust ?? []).length > 0 && (
            <div className="home-hero__trust">
              {hero.trust.map((item, index) => (
                <div className="home-hero__trust-item" key={index}>
                  <span className="material-symbols-outlined">{item.icon}</span>
                  <span>{item.text}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="home-hero__visual" data-reveal>
          <div className="home-hero__visual-border" />
          <img src={img(hero.sideImage, '/images/sukran-panel-cihazlar.jpg')} alt={hero.sideImageAlt ?? ''} className="home-hero__image" />
          {(hero.floatingTitle || hero.floatingText) && (
            <div className="home-hero__floating-card">
              <span className="material-symbols-outlined">trending_up</span>
              <div>
                <small>{hero.floatingTitle}</small>
                <strong>{hero.floatingText}</strong>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );

  const dividerSection = (
    <div className="home-divider" key="divider">
      <span />
      <span className="material-symbols-outlined">{divider.icon || 'restaurant'}</span>
      <span />
    </div>
  );

  const featuresSection = (
    <section id="ozellikler" className="home-section home-features" key="features">
      <div className="home-section-heading" data-reveal>
        {features.eyebrow && <span className="home-eyebrow">{features.eyebrow}</span>}
        <h2>{features.title}</h2>
        {features.description && <p>{features.description}</p>}
      </div>

      {(features.steps ?? []).length > 0 && (
        <div className="home-process" data-reveal>
          {features.steps.map((step, index) => (
            <div className="home-process__group" key={index}>
              <div className="home-process__step">
                <span className="material-symbols-outlined">{step.icon}</span>
                <strong>{step.title}</strong>
              </div>
              {index < features.steps.length - 1 && (
                <span className="material-symbols-outlined home-process__arrow">arrow_forward</span>
              )}
            </div>
          ))}
        </div>
      )}

      <div className="home-bento">
        {(features.cards ?? []).map((card, index) => (
          <article
            key={index}
            className={`home-bento__card ${card.dark ? 'home-bento__card--large home-bento__card--dark' : ''}`}
            data-reveal
          >
            <span className={`material-symbols-outlined ${card.dark ? 'home-bento__decoration' : 'home-bento__icon'}`}>
              {card.icon}
            </span>
            {card.label && <span className="home-bento__label">{card.label}</span>}
            <h3>{card.title}</h3>
            <p>{card.text}</p>
            {card.dark && <div className="home-bento__line" />}
          </article>
        ))}
      </div>
    </section>
  );

  const uniqueSection = (
    <section id="farkimiz" className="home-section home-unique" key="unique">
      <div className="home-section-heading" data-reveal>
        {unique.eyebrow && <span className="home-eyebrow">{unique.eyebrow}</span>}
        <h2>{unique.title}</h2>
        {unique.description && <p>{unique.description}</p>}
      </div>

      <div className="home-unique__grid" data-reveal>
        {(unique.items ?? []).map((feature, index) => (
          <article className="home-unique__card" key={index}>
            <span className="material-symbols-outlined">{feature.icon}</span>
            <h3>{feature.title}</h3>
            <p>{feature.text}</p>
          </article>
        ))}
      </div>
    </section>
  );

  const platformSection = (
    <section id="platform" className="home-platform" key="platform">
      <div className="home-platform__container">
        <div className="home-platform__content" data-reveal>
          {platform.eyebrow && <span className="home-eyebrow home-eyebrow--light">{platform.eyebrow}</span>}
          <h2>{platform.title}</h2>
          <p className="home-platform__description">{platform.description}</p>

          <div className="home-platform__features">
            {(platform.items ?? []).map((item, index) => (
              <div className="home-platform__feature" key={index}>
                <span className="material-symbols-outlined">{item.icon}</span>
                <div>
                  <h3>{item.title}</h3>
                  <p>{item.text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="home-platform__visual" data-reveal>
          <div className="home-platform__visual-border" />
          <img src={img(platform.image, '/images/kayit-restoran.jpg')} alt={platform.imageAlt ?? ''} className="home-platform__image" />
          {(platform.metricTitle || platform.metricText) && (
            <div className="home-platform__metric">
              <span className="material-symbols-outlined">bolt</span>
              <div>
                <strong>{platform.metricTitle}</strong>
                <small>{platform.metricText}</small>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );

  const pricingSection = (
    <section id="paketler" className="home-section home-pricing" key="pricing">
      <div className="home-section-heading" data-reveal>
        {pricing.eyebrow && <span className="home-eyebrow">{pricing.eyebrow}</span>}
        <h2>{pricing.title}</h2>
        {pricing.description && <p>{pricing.description}</p>}

        <div className="home-billing">
          <span className={!isYearly ? 'home-billing__label home-billing__label--active' : 'home-billing__label'}>
            {pricing.monthlyLabel}
          </span>
          <button
            type="button"
            className={`home-billing__switch ${isYearly ? 'home-billing__switch--active' : ''}`}
            onClick={() => setIsYearly((currentValue) => !currentValue)}
            aria-label={tx("Faturalandırma dönemini değiştir")}
            aria-pressed={isYearly}
          >
            <span />
          </button>
          <span className={isYearly ? 'home-billing__label home-billing__label--active' : 'home-billing__label'}>
            {pricing.yearlyLabel}
          </span>
          <strong className="home-billing__discount">{tx('%{p} İndirim', { p: plans[0]?.annualDiscountPercent ?? 10 })}</strong>
        </div>
      </div>

      <div className="home-pricing__grid">
        {plansError && <p className="home-price-card__description">{tx(plansError)}</p>}

        {plans.map((plan) => {
          const featured = Boolean(plan.isHighlighted);
          const buttonText =
            tx(planButtonText[plan.code] ?? (plan.isQuoteOnly ? pricing.contactLabel : pricing.startLabel));
          const total = displayedTotal(plan);

          return (
            <article className={`home-price-card ${featured ? 'home-price-card--featured' : ''}`} key={plan.code} data-reveal>
              {featured && <span className="home-price-card__popular">{pricing.popularLabel}</span>}

              {/* Paket adları İngilizce ürün adı olabilir: lang="en" büyük harf dönüşümünü doğru yapar. */}
              <h3 lang="en">{tx(plan.displayName)}</h3>
              <p className="home-price-card__description">{tx(plan.summary)}</p>

              <div className="home-price-card__price">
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
                <span className="home-price-card__yearly-note">
                  <s>₺{formatPrice(plan.annualListTotal)}</s> · ₺{formatPrice(plan.annualSavings)} {tx('kazanç')}
                </span>
              )}

              {!isYearly && !plan.isQuoteOnly && plan.discountPercent > 0 && (
                <span className="home-price-card__yearly-note">
                  <s>₺{formatPrice(plan.monthlyListTotal)}</s> · {tx('%{p} kampanya indirimi', { p: plan.discountPercent })}
                </span>
              )}

              <ul className="home-price-card__features">
                {[...(plan.bullets ?? []).filter(item => plan.plan !== 5 || !item.includes('Gold paketteki her şey')), ...(plan.plan === 4 ? ['SmartMap ve Şükran Live'] : [])].map((feature) => (
                  <li key={feature}>
                    <span className="material-symbols-outlined">check</span>
                    <span>{tx(feature)}</span>
                  </li>
                ))}
              </ul>

              {plan.isQuoteOnly ? (
                <a
                  href={enterpriseContactHref}
                  target={ENTERPRISE_WHATSAPP ? '_blank' : undefined}
                  rel={ENTERPRISE_WHATSAPP ? 'noreferrer noopener' : undefined}
                  className="home-button home-price-card__button home-button--outline-dark"
                >
                  {buttonText}
                </a>
              ) : (
                <Link
                  to="/kayit-ol"
                  className={`home-button home-price-card__button ${featured ? 'home-button--brass' : 'home-button--outline-dark'}`}
                >
                  {buttonText}
                </Link>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );

  const faqSection = (
    <section className="home-section home-faq" key="faq">
      <div className="home-section-heading" data-reveal>
        {faq.eyebrow && <span className="home-eyebrow">{faq.eyebrow}</span>}
        <h2>{faq.title}</h2>
        {faq.description && <p>{faq.description}</p>}
      </div>

      <div className="home-faq__list" data-reveal>
        {faqItems.map((faqItem, index) => {
          const isActive = activeFaqId === index;
          return (
            <article className={`home-faq__item ${isActive ? 'home-faq__item--active' : ''}`} key={index}>
              <button type="button" className="home-faq__question" onClick={() => handleToggleFaq(index)} aria-expanded={isActive}>
                <span>{faqItem.question}</span>
                <span className="material-symbols-outlined">expand_more</span>
              </button>
              <div className="home-faq__answer">
                <div>
                  <p>{faqItem.answer}</p>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );

  const finalCtaSection = (
    <section className="home-final-cta" key="finalCta">
      <div className="home-final-cta__content" data-reveal>
        {finalCta.eyebrow && <span className="home-eyebrow home-eyebrow--light">{finalCta.eyebrow}</span>}
        <h2>{finalCta.title}</h2>
        {finalCta.description && <p>{finalCta.description}</p>}
        <div className="home-final-cta__actions">
          {finalCta.primaryLabel && (
            <SmartLink link={finalCta.primaryLink} className="home-button home-button--brass">
              {finalCta.primaryLabel}
            </SmartLink>
          )}
          {finalCta.secondaryLabel && (
            <SmartLink link={finalCta.secondaryLink} className="home-button home-button--outline-light">
              {finalCta.secondaryLabel}
            </SmartLink>
          )}
        </div>
      </div>
    </section>
  );

  const sections = {
    hero: heroSection,
    divider: dividerSection,
    features: featuresSection,
    unique: uniqueSection,
    platform: platformSection,
    pricing: pricingSection,
    faq: faqSection,
    finalCta: finalCtaSection,
  };

  // Tasarımcının belirlediği sıra; listede olmayan (yeni eklenmiş) bölümler sona eklenir.
  const order = [...new Set([...(home.sectionOrder ?? []), ...Object.keys(sections)])];
  const hidden = new Set(home.hidden ?? []);

  return (
    <div className="home-page">
      {order
        .filter((key) => sections[key] && !hidden.has(key))
        .map((key) =>
          cloneElement(sections[key], {
            'data-design-id': `section:${key}`,
            'data-design-label': HOME_SECTIONS.find((section) => section.key === key)?.label,
          }),
        )}
      <Blocks blocks={home.extraBlocks} scope="block:home" />
    </div>
  );
}

export default Home;
