import { DEFAULT_DESIGN, THEME_DEFAULTS } from './defaultDesign.js';

/** Sunucudaki SiteDesignRules.AllowedFonts ile AYNI liste. */
export const ALLOWED_FONTS = [
  'Inter', 'Montserrat', 'Poppins', 'Roboto', 'Open Sans', 'Lato', 'Nunito', 'Raleway',
  'Playfair Display', 'Merriweather', 'Lora', 'DM Sans', 'Work Sans', 'Rubik', 'Manrope',
  'Outfit', 'Source Sans 3', 'Cormorant Garamond', 'Josefin Sans', 'Quicksand',
];

const HEX = /^#[0-9a-fA-F]{6}$/;

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/**
 * Yayındaki/taslak tasarımı varsayılanın üzerine birleştirir. Diziler (menü, kartlar, sayfalar)
 * bütün olarak değiştirilir; nesneler alan alan birleştirilir.
 */
export function mergeDesign(base, override) {
  if (!isPlainObject(override)) return base;
  const result = { ...base };
  for (const [key, value] of Object.entries(override)) {
    if (value === undefined || value === null) continue;
    result[key] = isPlainObject(value) && isPlainObject(base?.[key]) ? mergeDesign(base[key], value) : value;
  }
  return result;
}

export function resolveDesign(json) {
  let parsed = {};
  if (typeof json === 'string') {
    try {
      parsed = JSON.parse(json || '{}');
    } catch {
      parsed = {};
    }
  } else if (isPlainObject(json)) {
    parsed = json;
  }
  return mergeDesign(DEFAULT_DESIGN, parsed);
}

/** "#06402B" → "6 64 43" (Tailwind'in <alpha-value> biçimi). */
function channels(hex) {
  const value = parseInt(hex.slice(1), 16);
  return `${(value >> 16) & 255} ${(value >> 8) & 255} ${value & 255}`;
}

function mix(hex, otherHex, amount) {
  const a = parseInt(hex.slice(1), 16);
  const b = parseInt(otherHex.slice(1), 16);
  const part = (shift) => Math.round(((a >> shift) & 255) * (1 - amount) + ((b >> shift) & 255) * amount);
  return `#${[16, 8, 0].map((shift) => part(shift).toString(16).padStart(2, '0')).join('')}`;
}

const COLOR_KEYS = ['brand', 'brandDark', 'accent', 'accentLight', 'background', 'surface', 'text', 'ink', 'muted', 'mutedStrong', 'line'];

const SHADOWS = [
  ['none', 'none'],
  ['0 4px 20px rgba(0, 0, 0, 0.05)', '0 12px 32px rgba(0, 0, 0, 0.1)'],
  ['0 6px 24px rgba(0, 0, 0, 0.09)', '0 18px 40px rgba(0, 0, 0, 0.16)'],
  ['0 10px 30px rgba(0, 0, 0, 0.14)', '0 24px 56px rgba(0, 0, 0, 0.24)'],
];

/** Tema → CSS değişkenleri. Değerler doğrulanır; geçersiz değer varsayılana düşer. */
export function themeVariables(theme) {
  const t = { ...THEME_DEFAULTS, ...(theme ?? {}) };
  const color = (key) => (HEX.test(t[key] ?? '') ? t[key] : THEME_DEFAULTS[key]);
  const font = (key) => (ALLOWED_FONTS.includes(t[key]) ? t[key] : THEME_DEFAULTS[key]);
  const number = (key, min, max) => {
    const value = Number(t[key]);
    return Number.isFinite(value) ? Math.min(max, Math.max(min, Math.round(value))) : THEME_DEFAULTS[key];
  };

  const vars = {};
  for (const key of COLOR_KEYS) {
    vars[`--t-${key}`] = channels(color(key));
  }

  const brand = color('brand');
  const brandDark = color('brandDark');
  const accent = color('accent');
  const accentLight = color('accentLight');

  // Mevcut public CSS'in kullandığı değişkenler (PublicLayout.css, Home.css, diğer sayfalar).
  Object.assign(vars, {
    '--public-primary': brandDark,
    '--public-primary-container': brand,
    '--public-primary-light': mix(brand, '#FFFFFF', 0.25),
    '--public-secondary': accent,
    '--public-secondary-dark': mix(accent, '#000000', 0.45),
    '--public-secondary-light': accentLight,
    '--public-background': color('background'),
    '--public-surface': color('surface'),
    '--public-surface-low': mix(color('background'), '#000000', 0.02),
    '--public-on-surface': color('text'),
    '--public-on-surface-variant': color('mutedStrong'),
    '--public-outline': color('muted'),
    '--public-outline-variant': mix(color('line'), '#000000', 0.08),
    '--public-border': color('line'),
    '--public-dark': color('ink'),
    '--public-dark-soft': mix(color('ink'), '#FFFFFF', 0.06),
  });

  const shadow = SHADOWS[number('shadow', 0, 3)];
  vars['--public-shadow-small'] = shadow[0];
  vars['--public-shadow-large'] = shadow[1];

  vars['--t-heading-font'] = `'${font('headingFont')}', sans-serif`;
  vars['--t-body-font'] = `'${font('bodyFont')}', sans-serif`;
  vars['--t-heading-weight'] = String(number('headingWeight', 400, 900));
  vars['--t-radius'] = `${number('radius', 0, 32)}px`;
  vars['--t-radius-scale'] = String(number('radius', 0, 32) / 12);
  vars['--t-button-radius'] = `${number('buttonRadius', 0, 40)}px`;
  vars['--t-base-font-size'] = `${number('baseFontSize', 13, 20)}px`;
  vars['--t-content-width'] = `${number('contentWidth', 960, 1600)}px`;
  return vars;
}

let appliedKeys = [];

/** Değişkenleri <html> üzerine yazar ve seçili yazı tiplerini yükler. */
export function applyTheme(theme) {
  const root = document.documentElement;
  const vars = themeVariables(theme);
  for (const key of appliedKeys) {
    if (!(key in vars)) root.style.removeProperty(key);
  }
  for (const [key, value] of Object.entries(vars)) {
    root.style.setProperty(key, value);
  }
  appliedKeys = Object.keys(vars);

  const t = { ...THEME_DEFAULTS, ...(theme ?? {}) };
  root.dataset.buttonStyle = ['solid', 'outline', 'soft'].includes(t.buttonStyle) ? t.buttonStyle : 'solid';
  root.dataset.headerStyle = ['light', 'dark', 'transparent'].includes(t.headerStyle) ? t.headerStyle : 'light';
  loadFonts([t.headingFont, t.bodyFont]);
}

const loadedFonts = new Set(['Inter', 'Montserrat']);

function loadFonts(fonts) {
  const missing = [...new Set(fonts)].filter((name) => ALLOWED_FONTS.includes(name) && !loadedFonts.has(name));
  if (missing.length === 0) return;
  missing.forEach((name) => loadedFonts.add(name));
  const families = missing.map((name) => `family=${name.replace(/ /g, '+')}:wght@400;500;600;700;800`).join('&');
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = `https://fonts.googleapis.com/css2?${families}&display=swap&subset=latin,latin-ext`;
  document.head.appendChild(link);
}
