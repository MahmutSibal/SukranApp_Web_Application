import { useEffect } from 'react';

/**
 * [data-reveal] öğelerini ekrana girdikçe görünür yapar. `deps` değişince (ör. tasarım önizlemesinde
 * yeni kart eklenince) yeniden taranır; daha önce görünür olanlar görünür kalır.
 */
export default function useReveal(selector, deps = []) {
  useEffect(() => {
    const elements = document.querySelectorAll(`${selector} [data-reveal]:not(.is-visible)`);

    if (!('IntersectionObserver' in window)) {
      elements.forEach((element) => element.classList.add('is-visible'));
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries, currentObserver) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('is-visible');
          currentObserver.unobserve(entry.target);
        });
      },
      { threshold: 0.12 },
    );

    elements.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selector, ...deps]);
}
