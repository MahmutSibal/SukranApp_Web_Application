import { useSyncExternalStore } from 'react';

/**
 * Sitenin ve QR menünün ortak dil seçimi (Türkçe / İngilizce). Seçim bu cihazda hatırlanır;
 * sitede seçilen dil QR menüde de geçerli olur, tersi de.
 */
const STORAGE_KEY = 'sukran_lang';
const EVENT = 'sukran:lang';

function detect() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY) ?? localStorage.getItem('sukran_menu_lang');
    if (saved === 'tr' || saved === 'en') return saved;
  } catch {
    // Gizli sekmede localStorage kapalı olabilir.
  }
  return (navigator.language || 'tr').toLowerCase().startsWith('tr') ? 'tr' : 'en';
}

let current = typeof window === 'undefined' ? 'tr' : detect();

export function getLang() {
  return current;
}

export function setLang(lang) {
  if (lang !== 'tr' && lang !== 'en') return;
  current = lang;
  try {
    localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    // yok say
  }
  document.documentElement.lang = lang;
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(callback) {
  window.addEventListener(EVENT, callback);
  return () => window.removeEventListener(EVENT, callback);
}

export function useLang() {
  return useSyncExternalStore(subscribe, getLang, () => 'tr');
}

if (typeof document !== 'undefined') document.documentElement.lang = current;

