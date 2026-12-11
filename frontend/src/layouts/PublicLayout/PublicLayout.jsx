import { useState } from 'react';
import { Link, Outlet } from 'react-router-dom';

import PayTrBadge from '../../components/PayTrBadge.jsx';
import { openCookiePreferences } from '../../privacy/cookieConsent.js';
import SmartLink from '../../siteDesign/SmartLink.jsx';
import { isSafeImage } from '../../siteDesign/safeUrl.js';
import { useSiteDesign } from '../../siteDesign/context.js';
import Blocks from '../../siteDesign/Blocks.jsx';
import './PublicLayout.css';
import { useTx } from '../../i18n/useTx.js';
import LanguageToggle from '../../i18n/LanguageToggle.jsx';

/** Hukuki metinler zorunludur: Tasarımcı bu bağlantıları kaldıramaz (yalnızca başlığı değişir). */
const legalLinks = [
  { label: 'KVKK Aydınlatma Metni', path: '/kvkk' },
  { label: 'Gizlilik Politikası', path: '/gizlilik-politikasi' },
  { label: 'Kullanım Koşulları', path: '/kullanim-kosullari' },
  { label: 'Mesafeli Satış Sözleşmesi', path: '/mesafeli-satis-sozlesmesi' },
  { label: 'İptal ve İade Politikası', path: '/iptal-ve-iade-politikasi' },
  { label: 'Çerez Politikası', path: '/cerez-politikasi' },
];

function PublicLayout() {
  const tx = useTx();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const { design } = useSiteDesign();
  const { site, header, footer } = design;

  // Tasarımcının "menüde göster" dediği özel sayfalar üst menünün sonuna eklenir.
  const pageNav = (design.pages ?? [])
    .filter((page) => page.published && page.showInNav)
    .map((page) => ({ label: page.title, link: `/sayfa/${page.slug}` }));
  const navigationItems = [...(header.nav ?? []), ...pageNav].filter((item) => item?.label);

  const logo = isSafeImage(site.logo) ? site.logo : '/sukranapp.webp?v=3';
  const hasAnnouncement = Boolean(site.announcementText?.trim());

  const extraColumns = (footer.extraColumns ?? []).filter((column) => column?.title).slice(0, 4);
  const footerColumnCount = 1 + extraColumns.length + (footer.showNav !== false ? 1 : 0) + (footer.showContact !== false ? 1 : 0);

  const closeMobileMenu = () => setIsMobileMenuOpen(false);
  const toggleMobileMenu = () => setIsMobileMenuOpen((currentValue) => !currentValue);

  const navClass = (base) => ({ isActive }) => `${base} ${isActive ? `${base}--active` : ''}`;

  return (
    <div className={`public-layout ${hasAnnouncement ? 'public-layout--announcement' : ''}`}>
      {hasAnnouncement && (
        <div className="public-announcement" role="status">
          {site.announcementLink ? (
            <SmartLink link={site.announcementLink}>{site.announcementText}</SmartLink>
          ) : (
            <span>{site.announcementText}</span>
          )}
        </div>
      )}

      <header className="public-header" data-design-id="header" data-design-label="Üst menü">
        <div className="public-header__container">
          <Link to="/" className="public-brand" onClick={closeMobileMenu} aria-label={`${site.name} ${tx('ana sayfa')}`}>
            <img src={logo} alt={`${site.name} ${tx('logosu')}`} className="public-brand__logo" />
            <span className="public-brand__name">{site.name}</span>
          </Link>

          <nav className="public-navigation" aria-label={tx("Ana navigasyon")}>
            {navigationItems.map((item) => (
              <SmartLink key={`${item.label}-${item.link}`} link={item.link} nav className={navClass('public-navigation__link')}>
                {item.label}
              </SmartLink>
            ))}
          </nav>

          <div className="public-header__actions">
            <LanguageToggle />
            {header.showLogin && (
              <SmartLink link={header.loginLink} className="public-header__login">
                {header.loginLabel}
              </SmartLink>
            )}
            {header.showCta && (
              <SmartLink link={header.ctaLink} className="public-button public-button--primary public-button--small">
                {header.ctaLabel}
              </SmartLink>
            )}
          </div>

          <button
            type="button"
            className={`public-mobile-menu-button ${isMobileMenuOpen ? 'public-mobile-menu-button--active' : ''}`}
            onClick={toggleMobileMenu}
            aria-label={isMobileMenuOpen ? tx("Mobil menüyü kapat") : tx("Mobil menüyü aç")}
            aria-expanded={isMobileMenuOpen}
            aria-controls="public-mobile-navigation"
          >
            <span className="public-mobile-menu-button__line" />
            <span className="public-mobile-menu-button__line" />
            <span className="public-mobile-menu-button__line" />
          </button>
        </div>

        <div
          id="public-mobile-navigation"
          className={`public-mobile-navigation ${isMobileMenuOpen ? 'public-mobile-navigation--open' : ''}`}
        >
          <nav className="public-mobile-navigation__links" aria-label={tx("Mobil navigasyon")}>
            {navigationItems.map((item) => (
              <SmartLink
                key={`${item.label}-${item.link}`}
                link={item.link}
                nav
                onClick={closeMobileMenu}
                className={navClass('public-mobile-navigation__link')}
              >
                {item.label}
              </SmartLink>
            ))}
          </nav>

          <div className="public-mobile-navigation__actions">
            <LanguageToggle className="language-toggle--block" />
            {header.showLogin && (
              <SmartLink link={header.loginLink} className="public-button public-button--outline" onClick={closeMobileMenu}>
                {header.loginLabel}
              </SmartLink>
            )}
            {header.showCta && (
              <SmartLink link={header.ctaLink} className="public-button public-button--primary" onClick={closeMobileMenu}>
                {header.ctaLabel}
              </SmartLink>
            )}
          </div>
        </div>
      </header>

      <main className="public-main">
        <Outlet />
      </main>

      {(footer.topBlocks ?? []).length > 0 && (
        <div data-design-id="footer:top" data-design-label="Alt bilgi üstü bloklar">
          <Blocks blocks={footer.topBlocks} scope="block:footer" />
        </div>
      )}

      <footer
        className="public-footer"
        data-footer-style={footer.style || 'dark'}
        data-design-id="footer"
        data-design-label="Alt bilgi"
      >
        <div className="public-footer__container">
          <div className="public-footer__content" style={{ '--footer-cols': footerColumnCount }}>
            <div className="public-footer__brand-column">
              <Link to="/" className="public-footer__brand" aria-label={`${site.name} ${tx('ana sayfa')}`}>
                <img src={logo} alt={`${site.name} logosu`} className="public-footer__logo" />
                <span>{site.name}</span>
              </Link>

              <p className="public-footer__description">{footer.description}</p>

              {footer.showPaymentBadge && (
                <div style={{ marginTop: 16 }}>
                  <PayTrBadge compact dark />
                </div>
              )}
            </div>

            {footer.showNav !== false && (
            <div className="public-footer__column">
              <h2 className="public-footer__title">{footer.navTitle}</h2>
              {(footer.navLinks ?? []).filter((item) => item?.label).map((item) => (
                <SmartLink key={`${item.label}-${item.link}`} link={item.link}>
                  {item.label}
                </SmartLink>
              ))}
            </div>
            )}

            {extraColumns.map((column, columnIndex) => (
              <div className="public-footer__column" key={`col-${columnIndex}`}>
                <h2 className="public-footer__title">{column.title}</h2>
                {(column.links ?? []).filter((item) => item?.label).map((item, index) => (
                  <SmartLink key={`${index}-${item.link}`} link={item.link}>
                    {item.label}
                  </SmartLink>
                ))}
              </div>
            ))}

            <div className="public-footer__column">
              <h2 className="public-footer__title">{footer.legalTitle}</h2>
              {legalLinks.map((item) => (
                <Link key={item.path} to={item.path}>
                  {tx(item.label)}
                </Link>
              ))}
              <button type="button" onClick={openCookiePreferences} className="text-left">
                {tx("Çerez Tercihleri")}
              </button>
            </div>

            {footer.showContact !== false && (
            <div className="public-footer__column">
              <h2 className="public-footer__title">{footer.contactTitle}</h2>

              {footer.email && <a href={`mailto:${footer.email}`}>{footer.email}</a>}
              {footer.phone && <SmartLink link={footer.phoneLink}>{footer.phone}</SmartLink>}
              {footer.address && (
                <address className="public-footer__address not-italic" style={{ whiteSpace: 'pre-line' }}>
                  {footer.address}
                </address>
              )}

              {footer.showSocials !== false && (
              <div className="public-footer__socials">
                {(footer.socials ?? []).map((social) => (
                  <SmartLink
                    key={`${social.icon}-${social.link}`}
                    link={social.link}
                    aria-label={social.label}
                    className="public-footer__social-link"
                  >
                    <span className="material-symbols-outlined">{social.icon}</span>
                  </SmartLink>
                ))}
              </div>
              )}
            </div>
            )}
          </div>

          <div className="public-footer__bottom">
            <span>{footer.copyright}</span>
            <span>{footer.tagline}</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default PublicLayout;
