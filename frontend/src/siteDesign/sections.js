import { cloneElement } from 'react';

/**
 * Hazır sayfaların (Hizmetler, Hakkımızda, İletişim) bölümlerini Tasarımcının sırasına göre dizer,
 * gizlenenleri çıkarır ve önizlemede seçilebilsin diye data-design-id ekler.
 * Kimlik biçimi: "section:{sayfa}.{bölüm}" (ana sayfa: "section:{bölüm}").
 */
export function orderedSections(sections, pageDesign, labels, pageKey) {
  const order = [...new Set([...(pageDesign?.sectionOrder ?? []), ...Object.keys(sections)])];
  const hidden = new Set(pageDesign?.hidden ?? []);
  return order
    .filter((key) => sections[key] && !hidden.has(key))
    .map((key) =>
      cloneElement(sections[key], {
        key,
        'data-design-id': pageKey ? `section:${pageKey}.${key}` : `section:${key}`,
        'data-design-label': labels.find((section) => section.key === key)?.label,
      }),
    );
}

/** Çok satırlı metni satır listesine çevirir (boş satırlar atlanır). */
export function lines(text) {
  return String(text ?? '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
}
