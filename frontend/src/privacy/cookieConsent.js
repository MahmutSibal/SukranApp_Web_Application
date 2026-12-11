/**
 * Çerez tercihi. Site şu an yalnızca çalışması için zorunlu çerez ve tarayıcı depolaması
 * kullanır (oturum, sepet, QR masa oturumu, bot koruması, ödeme sayfası). İleride analiz
 * ya da pazarlama aracı eklenirse YALNIZCA hasOptionalConsent() true iken yüklenmelidir.
 */
const STORAGE_KEY = 'sukran_cookie_consent';
const VERSION = 1;
const OPEN_EVENT = 'sukran:cookie-preferences';

export function readCookieConsent() {
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
    return value?.v === VERSION ? value : null;
  } catch {
    return null;
  }
}

/** @param {'all'|'necessary'} choice */
export function saveCookieConsent(choice) {
  const value = { v: VERSION, choice, at: new Date().toISOString() };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
  } catch {
    // Depolama kapalıysa bant bu oturumda tekrar çıkmaz; sayfa yenilenince yeniden sorulur.
  }
  return value;
}

export function hasOptionalConsent() {
  return readCookieConsent()?.choice === 'all';
}

/** Alt bilgideki "Çerez Tercihleri" bağlantısı bandı yeniden açar. */
export function openCookiePreferences() {
  window.dispatchEvent(new Event(OPEN_EVENT));
}

export function onOpenCookiePreferences(handler) {
  window.addEventListener(OPEN_EVENT, handler);
  return () => window.removeEventListener(OPEN_EVENT, handler);
}

// Çerez bandı açıkken alttaki diğer yüzen öğeler (kılavuz ipucu vb.) gizlenir; üst üste binmesinler.
const BANNER_EVENT = 'sukran:cookie-banner';
let bannerOpen = false;

export function setCookieBannerOpen(open) {
  if (bannerOpen === open) return;
  bannerOpen = open;
  window.dispatchEvent(new Event(BANNER_EVENT));
}

export function isCookieBannerOpen() {
  return bannerOpen;
}

export function onCookieBannerChange(handler) {
  window.addEventListener(BANNER_EVENT, handler);
  return () => window.removeEventListener(BANNER_EVENT, handler);
}
