import { useCallback } from 'react';
import { useLang } from './lang.js';
import { SITE_EN } from './siteEn.js';
import { UI_EN } from './uiEn.js';

export function translate(lang, text, vars) {
  let out = lang === 'en' ? UI_EN[text] ?? SITE_EN[text] ?? text : text;
  if (vars) for (const [key, value] of Object.entries(vars)) out = out.split(`{${key}}`).join(String(value));
  return out;
}

/** Bileşenlerde: const tx = useTx(); tx('Giriş Yap') */
export function useTx() {
  const lang = useLang();
  return useCallback((text, vars) => translate(lang, text, vars), [lang]);
}
