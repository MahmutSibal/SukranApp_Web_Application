import Blocks from '../../siteDesign/Blocks.jsx';
import SmartLink from '../../siteDesign/SmartLink.jsx';
import { useSiteDesign } from '../../siteDesign/context.js';
import { ABOUT_SECTIONS } from '../../siteDesign/pageDefaults.js';
import { isSafeImage } from '../../siteDesign/safeUrl.js';
import { orderedSections } from '../../siteDesign/sections.js';
import useReveal from '../../siteDesign/useReveal.js';

import './About.css';
import { useTx } from '../../i18n/useTx.js';

const PROBLEM_SIZES = new Set(['large', 'medium', 'wide', 'small', 'full']);

/** Bütün metin, görsel ve kartlar Tasarımcı panelinden gelir (design.about). */
function About() {
  const tx = useTx();
  const { design } = useSiteDesign();
  const page = design.about;
  const { hero, who, story, vision, problems, values, businesses, working, manifesto, finalCta } = page;
  const img = (src, fallback) => (isSafeImage(src) ? src : fallback);

  useReveal('.about-page', [page]);

  const buttons = (data, withArrow) => (
    <>
      {data.primaryLabel && (
        <SmartLink link={data.primaryLink} className="about-button about-button--brass">
          {data.primaryLabel}
          {withArrow && <span className="material-symbols-outlined">arrow_forward</span>}
        </SmartLink>
      )}
      {data.secondaryLabel && (
        <SmartLink link={data.secondaryLink} className="about-button about-button--light-outline">
          {data.secondaryLabel}
        </SmartLink>
      )}
    </>
  );

  const sections = {
    hero: (
      <section className="about-hero">
        <img src={img(hero.backgroundImage, '/images/hakkimizda-tablet.jpg')} alt="" className="about-hero__background" />

        <div
          className="about-hero__overlay"
          style={{ opacity: Math.max(0, Math.min(100, Number(hero.overlayOpacity ?? 100))) / 100 }}
        />

        <div className="about-hero__container">
          <div className="about-hero__content" data-reveal>
            {hero.eyebrow && (
              <div className="about-eyebrow">
                <span />
                <strong>{hero.eyebrow}</strong>
              </div>
            )}

            <h1>
              {hero.titleBefore}
              {hero.titleAccent && <span> {hero.titleAccent} </span>}
              {hero.titleAfter}
            </h1>

            {hero.description && <p>{hero.description}</p>}

            <div className="about-hero__actions">{buttons(hero, true)}</div>
          </div>

          <div className="about-hero__visual" data-reveal>
            <div className="about-hero__visual-border" />

            <img src={img(hero.visualImage, '/images/hakkimizda-tablet.jpg')} alt={hero.visualAlt || ''} />

            {(hero.labelSmall || hero.labelStrong) && (
              <div className="about-hero__visual-label">
                <span className="material-symbols-outlined">verified</span>

                <div>
                  <small>{hero.labelSmall}</small>
                  <strong>{hero.labelStrong}</strong>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>
    ),

    who: (
      <section className="about-who">
        <div className="about-who__container" data-reveal>
          <div className="about-who__heading">
            <span>{who.eyebrow}</span>
            <h2>{who.title}</h2>
            <div />
          </div>

          <div className="about-who__content">
            {who.lead && <p className="about-who__lead">{who.lead}</p>}

            <div className="about-who__columns">
              {who.columnOne && <p>{who.columnOne}</p>}
              {who.columnTwo && <p>{who.columnTwo}</p>}
            </div>
          </div>
        </div>
      </section>
    ),

    story: (
      <section className="about-story">
        <div className="about-story__container" data-reveal>
          {story.eyebrow && <span className="about-section-eyebrow">{story.eyebrow}</span>}

          <h2>{story.title}</h2>

          {story.text && <p>{story.text}</p>}

          <div className="about-story__metrics">
            {(story.metrics ?? []).filter((metric) => metric?.label).map((metric, index) => (
              <div key={`${index}-${metric.label}`}>
                <strong>{metric.value}</strong>
                <span>{metric.label}</span>
              </div>
            ))}
          </div>
        </div>
      </section>
    ),

    vision: (
      <section className="about-vision">
        <div className="about-container about-vision__grid">
          <article data-reveal>
            <span className="material-symbols-outlined">{vision.visionIcon || 'visibility'}</span>
            <small>{vision.visionEyebrow}</small>
            <h2>{vision.visionTitle}</h2>
            <p>{vision.visionText}</p>
          </article>

          <article data-reveal>
            <span className="material-symbols-outlined">{vision.missionIcon || 'rocket_launch'}</span>
            <small>{vision.missionEyebrow}</small>
            <h2>{vision.missionTitle}</h2>
            <p>{vision.missionText}</p>
          </article>
        </div>
      </section>
    ),

    problems: (
      <section className="about-problems">
        <div className="about-container">
          <div className="about-section-heading" data-reveal>
            <span>{problems.eyebrow}</span>
            <h2>{problems.title}</h2>
            {problems.description && <p>{problems.description}</p>}
          </div>

          <div className="about-problems__grid">
            {(problems.items ?? []).filter((item) => item?.title).map((item, index) => (
              <article
                className={`about-problem-card about-problem-card--${PROBLEM_SIZES.has(item.size) ? item.size : 'medium'} ${
                  item.dark ? 'about-problem-card--dark' : ''
                }`}
                key={`${index}-${item.title}`}
                data-reveal
              >
                <div>
                  <span className="material-symbols-outlined">{item.icon}</span>
                  <h3>{item.title}</h3>
                  <p>{item.text}</p>
                </div>

                {item.solution && (
                  <div className="about-problem-card__solution">
                    <span>{problems.solutionLabel || tx("Çözüm")}</span>
                    <p>{item.solution}</p>
                  </div>
                )}
              </article>
            ))}
          </div>
        </div>
      </section>
    ),

    values: (
      <section className="about-values">
        <div className="about-container">
          <div className="about-section-heading" data-reveal>
            <span>{values.eyebrow}</span>
            <h2>{values.title}</h2>
          </div>

          <div className="about-values__list">
            {(values.items ?? []).filter((item) => item?.title).map((item, index) => (
              <article key={`${index}-${item.title}`} data-reveal>
                <span>{item.number}</span>
                <h3>{item.title}</h3>
                <p>{item.text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>
    ),

    businesses: (
      <section className="about-businesses">
        <div className="about-container">
          <div className="about-businesses__heading" data-reveal>
            {businesses.eyebrow && <span className="about-section-eyebrow">{businesses.eyebrow}</span>}

            <h2>
              {businesses.titleBefore}
              {businesses.titleAccent && <span> {businesses.titleAccent} </span>}
              {businesses.titleAfter}
            </h2>
          </div>

          <div className="about-businesses__grid">
            {(businesses.items ?? []).filter((item) => item?.title).map((item, index) => (
              <article key={`${index}-${item.title}`} data-reveal>
                <span className="material-symbols-outlined">{item.icon}</span>
                <h3>{item.title}</h3>
                <p>{item.text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>
    ),

    working: (
      <section className="about-working">
        <div className="about-container">
          <div className="about-working__heading" data-reveal>
            <div>
              <span>{working.eyebrow}</span>
              <h2>{working.title}</h2>
            </div>

            {working.description && <p>{working.description}</p>}
          </div>

          <div className="about-working__steps">
            <div className="about-working__line" />

            {(working.steps ?? []).filter((step) => step?.title).map((step, index) => (
              <article key={`${index}-${step.title}`} data-reveal>
                <span>{step.number}</span>
                <h3>{step.title}</h3>
                <p>{step.text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>
    ),

    manifesto: (
      <section className="about-manifesto">
        <div className="about-manifesto__decoration" />

        <div className="about-manifesto__content" data-reveal>
          <span className="material-symbols-outlined">format_quote</span>

          <blockquote>
            {manifesto.textBefore}
            {manifesto.textAccent && <strong> {manifesto.textAccent} </strong>}
            {manifesto.textAfter}
          </blockquote>

          {manifesto.signature && (
            <div>
              <span />
              <small>{manifesto.signature}</small>
              <span />
            </div>
          )}
        </div>
      </section>
    ),

    finalCta: (
      <section className="about-final-cta">
        <div className="about-final-cta__card" data-reveal>
          <div>
            {finalCta.eyebrow && <span className="about-section-eyebrow">{finalCta.eyebrow}</span>}
            <h2>{finalCta.title}</h2>
            {finalCta.description && <p>{finalCta.description}</p>}
          </div>

          <div className="about-final-cta__actions">{buttons(finalCta, false)}</div>
        </div>
      </section>
    ),
  };

  return (
    <div className="about-page">
      {orderedSections(sections, page, ABOUT_SECTIONS, 'about')}
      <Blocks blocks={page.extraBlocks} scope="block:about" />
    </div>
  );
}

export default About;
