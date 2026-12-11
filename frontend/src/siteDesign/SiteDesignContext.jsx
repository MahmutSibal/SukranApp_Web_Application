import { useEffect, useMemo, useState } from 'react';
import { useLang } from '../i18n/lang.js';
import { translateDesign } from '../i18n/siteEn.js';

import { siteDesignApi } from '../api/siteDesign.js';
import { PREVIEW_MESSAGE, PREVIEW_NAVIGATE, PREVIEW_READY, SiteDesignContext } from './context.js';
import PreviewEditor from './PreviewEditor.jsx';
import { applyTheme, resolveDesign } from './theme.js';

/**
 * Sitenin görünümü ve içerikleri. Ziyaretçi yayındaki tasarımı görür.
 *
 * Önizleme: Tasarımcı paneli siteyi bir iframe içinde "?designPreview=1" ile açar ve
 * taslağı postMessage ile gönderir. Mesaj yalnızca AYNI kökenden (bizim panelimizden)
 * ve üst pencereden kabul edilir; başka bir site bu sayfayı çerçeveleyip içerik basamaz
 * (X-Frame-Options: SAMEORIGIN zaten başka siteye çerçeveyi kapatır).
 * Önizlemedeki taslak hiçbir yere kaydedilmez; yalnızca o sekmede görünür.
 */

const CACHE_KEY = 'sukran_site_design_v1';
const PREVIEW_KEY = 'sukran_design_preview';

function readCache() {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeCache(value) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(value));
  } catch {
    // Depolama kapalıysa önbelleksiz devam edilir.
  }
}

function detectPreview() {
  if (typeof window === 'undefined' || window.parent === window) return false;
  try {
    if (new URLSearchParams(window.location.search).get('designPreview') === '1') {
      sessionStorage.setItem(PREVIEW_KEY, '1');
      return true;
    }
    return sessionStorage.getItem(PREVIEW_KEY) === '1';
  } catch {
    return false;
  }
}

export function SiteDesignProvider({ children }) {
  const [isPreview] = useState(detectPreview);
  const [publishedJson, setPublishedJson] = useState(() => readCache()?.json ?? '{}');
  const [previewJson, setPreviewJson] = useState(null);

  useEffect(() => {
    let cancelled = false;
    siteDesignApi
      .getPublished()
      .then((data) => {
        if (cancelled || !data) return;
        setPublishedJson(data.json || '{}');
        writeCache({ json: data.json || '{}', version: data.version });
      })
      .catch(() => {
        // Sunucuya ulaşılamazsa önbellekteki veya varsayılan tasarım kullanılır.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!isPreview) return undefined;
    const onMessage = (event) => {
      if (event.origin !== window.location.origin || event.source !== window.parent) return;
      const data = event.data;
      if (!data || typeof data !== 'object') return;
      if (data.type === PREVIEW_MESSAGE && typeof data.json === 'string' && data.json.length < 600_000) {
        setPreviewJson(data.json);
      }
      if (data.type === PREVIEW_NAVIGATE && typeof data.path === 'string' && data.path.startsWith('/') && !data.path.startsWith('//')) {
        if (window.location.pathname !== data.path) {
          window.history.pushState({}, '', data.path);
          window.dispatchEvent(new PopStateEvent('popstate'));
        }
        window.scrollTo({ top: 0 });
      }
    };
    window.addEventListener('message', onMessage);
    window.parent.postMessage({ type: PREVIEW_READY }, window.location.origin);
    return () => window.removeEventListener('message', onMessage);
  }, [isPreview]);

  const design = useMemo(
    () => resolveDesign(isPreview && previewJson !== null ? previewJson : publishedJson),
    [isPreview, previewJson, publishedJson],
  );

  useEffect(() => {
    applyTheme(design.theme);
  }, [design.theme]);

  // İngilizce seçiliyse tasarımın varsayılan metinleri çevrilir. Tasarım önizlemesi her zaman Türkçe.
  const lang = useLang();
  const shown = useMemo(() => (lang === 'en' && !isPreview ? translateDesign(design) : design), [design, lang, isPreview]);
  const value = useMemo(() => ({ design: shown, isPreview, lang }), [shown, isPreview, lang]);
  return (
    <SiteDesignContext.Provider value={value}>
      {children}
      {isPreview && <PreviewEditor />}
    </SiteDesignContext.Provider>
  );
}

