import { useState } from 'react';

import { contactApi } from '../../api/contact.js';
import { ApiError } from '../../api/client.js';
import Blocks from '../../siteDesign/Blocks.jsx';
import SmartLink from '../../siteDesign/SmartLink.jsx';
import { useSiteDesign } from '../../siteDesign/context.js';
import { CONTACT_SECTIONS } from '../../siteDesign/pageDefaults.js';
import { isSafeImage } from '../../siteDesign/safeUrl.js';
import { lines, orderedSections } from '../../siteDesign/sections.js';
import useReveal from '../../siteDesign/useReveal.js';
import './Contact.css';
import { useTx } from '../../i18n/useTx.js';

/**
 * Metinler, kartlar, harita konumu ve bölüm sırası Tasarımcı panelinden gelir (design.contact).
 * Form alanları sabittir: sunucudaki iletişim talebi sözleşmesine bağlıdır.
 */
function Contact() {
  const tx = useTx();
  const { design } = useSiteDesign();
  const page = design.contact;
  const { hero, cards, form: content, process, location, faq, finalCta } = page;
  const img = (src, fallback) => (isSafeImage(src) ? src : fallback);

  const [activeFaq, setActiveFaq] = useState(0);
  const [isFormSubmitted, setIsFormSubmitted] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [formError, setFormError] = useState('');

  useReveal('.contact-page', [page]);

  const handleSubmit = async (event) => {
    event.preventDefault();

    const form = event.currentTarget;

    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }

    // Talep sunucuya gönderilir; Süper Admin'in Destek ekranına düşer ve
    // platform e-postasına bildirim gider.
    const data = new FormData(form);
    const text = (name) => String(data.get(name) ?? '').trim();
    const tableCount = Number.parseInt(text('tableCount'), 10);

    setIsSending(true);
    setFormError('');
    try {
      await contactApi.submit({
        fullName: text('fullName'),
        businessName: text('businessName'),
        email: text('email'),
        phone: text('phone'),
        city: text('city'),
        businessType: text('businessType') || null,
        subject: text('subject') || null,
        tableCount: Number.isFinite(tableCount) ? tableCount : null,
        message: text('message'),
        kvkkAccepted: data.get('kvkk') === 'on',
        website: text('website'),
      });
      setIsFormSubmitted(true);
      form.reset();
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : tx("Talebiniz gönderilemedi. Lütfen tekrar deneyin."));
    } finally {
      setIsSending(false);
    }
  };

  const scrollToForm = () => {
    document.getElementById('iletisim-formu')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const mapQuery = encodeURIComponent(location.mapQuery || 'Şanlıurfa, Türkiye');

  const sections = {
    hero: (
      <section className="contact-hero">
        <img src={img(hero.backgroundImage, '/images/iletisim-restoran.jpg')} alt="" className="contact-hero__background" />

        <div
          className="contact-hero__overlay"
          style={{ opacity: Math.max(0, Math.min(100, Number(hero.overlayOpacity ?? 100))) / 100 }}
        />

        <div className="contact-hero__container">
          <div className="contact-hero__content" data-reveal>
            {hero.eyebrow && (
              <div className="contact-eyebrow">
                <span />
                <strong>{hero.eyebrow}</strong>
              </div>
            )}

            <h1>
              {hero.title}
              {hero.titleAccent && <span> {hero.titleAccent}</span>}
            </h1>

            {hero.description && <p>{hero.description}</p>}

            <div className="contact-hero__trust">
              {(hero.trust ?? []).filter((item) => item?.text).map((item, index) => (
                <div key={`${index}-${item.text}`}>
                  <span className="material-symbols-outlined">check_circle</span>
                  {item.text}
                </div>
              ))}
            </div>
          </div>

          <div className="contact-hero__help" data-reveal>
            {hero.helpEyebrow && <span className="contact-hero__help-label">{hero.helpEyebrow}</span>}

            <h2>{hero.helpTitle}</h2>

            <div className="contact-hero__help-grid">
              {(hero.topics ?? []).filter((topic) => topic?.title).map((topic, index) => (
                <button type="button" key={`${index}-${topic.title}`} onClick={scrollToForm}>
                  <span className="material-symbols-outlined">{topic.icon}</span>
                  <strong>{topic.title}</strong>
                  <span className="material-symbols-outlined contact-hero__help-arrow">arrow_forward</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>
    ),

    cards: (
      <section className="contact-info">
        <div className="contact-container contact-info__grid">
          {(cards.items ?? []).filter((card) => card?.title).map((card, index) => {
            const inner = (
              <>
                <span className="material-symbols-outlined">{card.icon}</span>
                <small>{card.title}</small>
                <p>{card.text}</p>
                <strong>{card.value}</strong>
              </>
            );

            return card.link ? (
              <SmartLink link={card.link} className="contact-info__card" key={`${index}-${card.title}`} data-reveal>
                {inner}
              </SmartLink>
            ) : (
              <article className="contact-info__card" key={`${index}-${card.title}`} data-reveal>
                {inner}
              </article>
            );
          })}
        </div>
      </section>
    ),

    form: (
      <section id="iletisim-formu" className="contact-form-section">
        <div className="contact-container">
          <div className="contact-section-heading" data-reveal>
            <span>{content.eyebrow}</span>
            <h2>{content.title}</h2>
            {content.description && <p>{content.description}</p>}
          </div>

          <div className="contact-form-section__grid">
            <div className="contact-form-card" data-reveal>
                  {isFormSubmitted && (
                    <div
                      className="contact-form__success"
                      role="status"
                    >
                      <span className="material-symbols-outlined">
                        check_circle
                      </span>

                      <div>
                        <strong>{content.successTitle}</strong>
                        <p>{content.successText}</p>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setIsFormSubmitted(false);
                        }}
                        aria-label={tx("Başarı mesajını kapat")}
                      >
                        <span className="material-symbols-outlined">
                          close
                        </span>
                      </button>
                    </div>
                  )}

                  <form onSubmit={handleSubmit}>
                    <div className="contact-form__grid">
                      <div className="contact-field">
                        <label htmlFor="contact-full-name">
                          {tx("Ad Soyad")}
                          <span>*</span>
                        </label>

                        <input
                          id="contact-full-name"
                          name="fullName"
                          type="text"
                          placeholder={tx("Adınız ve soyadınız")}
                          required
                          autoComplete="name"
                        />
                      </div>

                      <div className="contact-field">
                        <label htmlFor="contact-business-name">
                          {tx("İşletme Adı")}
                          <span>*</span>
                        </label>

                        <input
                          id="contact-business-name"
                          name="businessName"
                          type="text"
                          placeholder={tx("Restoran veya café adı")}
                          required
                          autoComplete="organization"
                        />
                      </div>

                      <div className="contact-field">
                        <label htmlFor="contact-email">
                          {tx("E-posta Adresi")}
                          <span>*</span>
                        </label>

                        <input
                          id="contact-email"
                          name="email"
                          type="email"
                          placeholder="ornek@isletme.com"
                          required
                          autoComplete="email"
                        />
                      </div>

                      <div className="contact-field">
                        <label htmlFor="contact-phone">
                          {tx("Telefon Numarası")}
                          <span>*</span>
                        </label>

                        <input
                          id="contact-phone"
                          name="phone"
                          type="tel"
                          placeholder={tx("05XX XXX XX XX")}
                          required
                          autoComplete="tel"
                        />
                      </div>

                      <div className="contact-field">
                        <label htmlFor="contact-city">
                          {tx("Şehir")}
                          <span>*</span>
                        </label>

                        <input
                          id="contact-city"
                          name="city"
                          type="text"
                          placeholder={tx("Bulunduğunuz şehir")}
                          required
                          autoComplete="address-level2"
                        />
                      </div>

                      <div className="contact-field">
                        <label htmlFor="contact-business-type">
                          {tx("İşletme Türü")}
                          <span>*</span>
                        </label>

                        <select
                          id="contact-business-type"
                          name="businessType"
                          defaultValue=""
                          required
                        >
                          <option value="" disabled>
                            {tx("İşletme türünü seçin")}
                          </option>
                          <option value="restaurant">
                            {tx("Restoran")}
                          </option>
                          <option value="cafe">
                            {tx("Café / Bistro")}
                          </option>
                          <option value="fine-dining">
                            {tx("Fine Dining")}
                          </option>
                          <option value="hotel">{tx("Otel")}</option>
                          <option value="chain">
                            {tx("Zincir İşletme")}
                          </option>
                          <option value="other">{tx("Diğer")}</option>
                        </select>
                      </div>

                      <div className="contact-field">
                        <label htmlFor="contact-subject">
                          {tx("İlgilendiğiniz Konu")}
                          <span>*</span>
                        </label>

                        <select
                          id="contact-subject"
                          name="subject"
                          defaultValue=""
                          required
                        >
                          <option value="" disabled>
                            {tx("Görüşme konusunu seçin")}
                          </option>
                          <option value="demo">
                            {tx("Ücretsiz Demo")}
                          </option>
                          <option value="pricing">
                            {tx("Paket ve Fiyat Bilgisi")}
                          </option>
                          <option value="qr-menu">
                            {tx("QR Menü")}
                          </option>
                          <option value="payment">
                            {tx("Online Ödeme")}
                          </option>
                          <option value="panels">
                            {tx("Mutfak ve Garson Panelleri")}
                          </option>
                          <option value="enterprise">
                            {tx("Kurumsal Çözüm")}
                          </option>
                          <option value="support">
                            {tx("Teknik Destek")}
                          </option>
                        </select>
                      </div>

                      <div className="contact-field">
                        <label htmlFor="contact-table-count">
                          {tx("Yaklaşık Masa Sayısı")}
                        </label>

                        <input
                          id="contact-table-count"
                          name="tableCount"
                          type="number"
                          min="1"
                          placeholder={tx("Örneğin: 24")}
                        />
                      </div>
                    </div>

                    <div className="contact-field contact-field--full">
                      <label htmlFor="contact-message">
                        {tx("Mesajınız")}
                        <span>*</span>
                      </label>

                      <textarea
                        id="contact-message"
                        name="message"
                        placeholder={tx("İhtiyaçlarınızdan kısaca bahsedin...")}
                        rows="5"
                        required
                      />
                    </div>

                    <div className="contact-form__consent">
                      <input
                        id="contact-kvkk"
                        name="kvkk"
                        type="checkbox"
                        required
                      />

                      <label htmlFor="contact-kvkk">
                        {tx("KVKK bilgilendirmesini okudum ve iletişim amacıyla bilgilerimin işlenmesini kabul ediyorum.")}
                      </label>
                    </div>

                    {/* Bot tuzağı: insanlar görmez, botlar doldurur. */}
                    <input
                      type="text"
                      name="website"
                      tabIndex={-1}
                      autoComplete="off"
                      aria-hidden="true"
                      style={{ position: 'absolute', left: '-10000px', width: 1, height: 1, opacity: 0 }}
                    />

                    {formError && (
                      <p role="alert" style={{ color: '#b3261e', margin: '0 0 12px', fontSize: 14 }}>
                        {formError}
                      </p>
                    )}

                    <button
                      type="submit"
                      className="contact-button contact-button--primary"
                      disabled={isSending}
                    >
                      {isSending ? tx("Gönderiliyor...") : content.submitLabel || tx("Demo Talebi Gönder")}

                      <span className="material-symbols-outlined">
                        arrow_forward
                      </span>
                    </button>
                  </form>
            </div>

            <aside className="contact-advantages" data-reveal>
              {content.asideEyebrow && <span className="contact-advantages__eyebrow">{content.asideEyebrow}</span>}

              <h2>{content.asideTitle}</h2>

              {content.asideText && <p className="contact-advantages__description">{content.asideText}</p>}

              <div className="contact-advantages__list">
                {(content.advantages ?? []).filter((item) => item?.title).map((item, index) => (
                  <div key={`${index}-${item.title}`}>
                    <span className="material-symbols-outlined">{item.icon}</span>
                    <div>
                      <strong>{item.title}</strong>
                      <p>{item.text}</p>
                    </div>
                  </div>
                ))}
              </div>

              {(content.responseLabel || content.responseValue) && (
                <div className="contact-advantages__response">
                  <span className="material-symbols-outlined">schedule</span>
                  <div>
                    <small>{content.responseLabel}</small>
                    <strong>{content.responseValue}</strong>
                  </div>
                </div>
              )}
            </aside>
          </div>
        </div>
      </section>
    ),

    process: (
      <section className="contact-process">
        <div className="contact-container">
          <div className="contact-section-heading" data-reveal>
            <span>{process.eyebrow}</span>
            <h2>{process.title}</h2>
            {process.description && <p>{process.description}</p>}
          </div>

          <div className="contact-process__wrapper">
            <div className="contact-process__line" />

            <div className="contact-process__grid">
              {(process.steps ?? []).filter((step) => step?.title).map((step, index) => (
                <article key={`${index}-${step.title}`} data-reveal>
                  <span className="contact-process__number">{step.number}</span>
                  <div className="contact-process__icon">
                    <span className="material-symbols-outlined">{step.icon}</span>
                  </div>
                  <h3>{step.title}</h3>
                  <p>{step.text}</p>
                </article>
              ))}
            </div>
          </div>
        </div>
      </section>
    ),

    location: (
      <section className="contact-location">
        <div className="contact-container contact-location__grid">
          <div className="contact-location__content" data-reveal>
            {location.eyebrow && <span className="contact-location__eyebrow">{location.eyebrow}</span>}

            <h2>{location.title}</h2>

            {location.description && <p>{location.description}</p>}

            <div className="contact-location__details">
              {location.address && (
                <div>
                  <span className="material-symbols-outlined">business</span>
                  <div>
                    <strong>{location.addressTitle}</strong>
                    <p>{location.address}</p>
                  </div>
                </div>
              )}

              {location.hours && (
                <div>
                  <span className="material-symbols-outlined">schedule</span>
                  <div>
                    <strong>{location.hoursTitle}</strong>
                    <p>
                      {lines(location.hours).map((line, index) => (
                        <span key={`${index}-${line}`} style={{ display: 'block' }}>
                          {line}
                        </span>
                      ))}
                    </p>
                  </div>
                </div>
              )}
            </div>

            {location.mapButtonLabel && (
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${mapQuery}`}
                target="_blank"
                rel="noreferrer"
                className="contact-button contact-button--outline"
              >
                {location.mapButtonLabel}
                <span className="material-symbols-outlined">open_in_new</span>
              </a>
            )}
          </div>

          <div className="contact-location__map" data-reveal>
            <iframe
              title={tx("Konum haritası")}
              src={`https://www.google.com/maps?q=${mapQuery}&output=embed`}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              allowFullScreen
            />

            <div className="contact-location__marker">
              <span className="material-symbols-outlined">location_on</span>
              <strong>{location.markerTitle}</strong>
              <small>{location.markerSubtitle}</small>
            </div>
          </div>
        </div>
      </section>
    ),

    faq: (
      <section className="contact-faq">
        <div className="contact-faq__container">
          <div className="contact-section-heading" data-reveal>
            <span>{faq.eyebrow}</span>
            <h2>{faq.title}</h2>
          </div>

          <div className="contact-faq__list" data-reveal>
            {(faq.items ?? []).filter((item) => item?.question).map((item, index) => {
              const isActive = activeFaq === index;

              return (
                <article
                  className={`contact-faq__item ${isActive ? 'contact-faq__item--active' : ''}`}
                  key={`${index}-${item.question}`}
                >
                  <button
                    type="button"
                    onClick={() => setActiveFaq((current) => (current === index ? null : index))}
                    aria-expanded={isActive}
                  >
                    <span>{item.question}</span>
                    <span className="material-symbols-outlined">expand_more</span>
                  </button>

                  <div className="contact-faq__answer">
                    <div>
                      <p>{item.answer}</p>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>
    ),

    finalCta: (
      <section className="contact-final-cta">
        <div className="contact-final-cta__card" data-reveal>
          {finalCta.eyebrow && <span>{finalCta.eyebrow}</span>}

          <h2>{finalCta.title}</h2>

          {finalCta.description && <p>{finalCta.description}</p>}

          <div className="contact-final-cta__actions">
            {finalCta.primaryLabel && (
              <SmartLink link={finalCta.primaryLink} className="contact-button contact-button--brass">
                {finalCta.primaryLabel}
              </SmartLink>
            )}

            {finalCta.secondaryLabel && (
              <SmartLink link={finalCta.secondaryLink} className="contact-button contact-button--light-outline">
                {finalCta.secondaryLabel}
              </SmartLink>
            )}
          </div>
        </div>
      </section>
    ),
  };

  return (
    <div className="contact-page">
      {orderedSections(sections, page, CONTACT_SECTIONS, 'contact')}
      <Blocks blocks={page.extraBlocks} scope="block:contact" />
    </div>
  );
}

export default Contact;
