import { useEffect, useState } from 'react';

import { PREVIEW_MOVE, PREVIEW_SELECT, PREVIEW_SELECT_MODE, useSiteDesign } from './context.js';

/**
 * Önizleme içindeki "Seç" modu (yalnızca Tasarımcı panelinin iframe'inde çalışır):
 * - Sayfadaki bir parçaya (üst menü, bölüm, blok, alt bilgi) tıklanınca panelde düzenleyicisi açılır.
 * - Bölümler ve bloklar sayfa üzerinde tutup sürüklenerek sıralanır.
 * Parçalar data-design-id ile işaretlidir: "header", "footer", "section:hero",
 * "block:home:2", "block:page:kampanya:0". Sürükleme yalnızca aynı liste içinde geçerlidir.
 */

const STYLE_ID = 'sukran-design-select-style';
const CSS = `
html[data-design-select] [data-design-id] { cursor: pointer; }
html[data-design-select] [data-design-id]:hover { outline: 2px dashed #2563EB; outline-offset: -2px; }
html[data-design-select] [data-design-id][data-design-selected] { outline: 3px solid #2563EB; outline-offset: -3px; }
html[data-design-select] [data-design-id^="section:"], html[data-design-select] [data-design-id^="block:"] { cursor: grab; }
html[data-design-select] [data-design-id].sukran-drop-before { box-shadow: inset 0 6px 0 0 #2563EB; }
html[data-design-select] [data-design-id].sukran-drop-after { box-shadow: inset 0 -6px 0 0 #2563EB; }
html[data-design-select] [data-design-id].sukran-dragging { opacity: 0.45; }
html[data-design-select] a, html[data-design-select] button { pointer-events: none; }
.sukran-select-badge { position: fixed; z-index: 99999; pointer-events: none; background: #2563EB; color: #fff;
  font: 600 11px/1 Inter, sans-serif; padding: 5px 8px; border-radius: 6px; box-shadow: 0 4px 12px rgba(0,0,0,.2); }
`;

/** "block:page:slug:3" → { scope: "block:page:slug", index: 3 } */
function parseId(id) {
  if (!id) return null;
  if (id.startsWith('section:')) return { scope: 'section', key: id.slice(8) };
  const cut = id.lastIndexOf(':');
  if (id.startsWith('block:') && cut > 0) return { scope: id.slice(0, cut), index: Number(id.slice(cut + 1)) };
  return { scope: id };
}

function sameList(a, b) {
  const pa = parseId(a);
  const pb = parseId(b);
  return pa && pb && pa.scope === pb.scope && pa.scope !== 'header' && pa.scope !== 'footer';
}

export default function PreviewEditor() {
  const { design, isPreview } = useSiteDesign();
  const [enabled, setEnabled] = useState(false);
  const [selected, setSelected] = useState(null);

  // Panelden gelen mod ve seçim bilgisi.
  useEffect(() => {
    if (!isPreview) return undefined;
    const onMessage = (event) => {
      if (event.origin !== window.location.origin || event.source !== window.parent) return;
      if (event.data?.type === PREVIEW_SELECT_MODE) {
        setEnabled(Boolean(event.data.on));
        setSelected(typeof event.data.selected === 'string' ? event.data.selected : null);
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [isPreview]);

  useEffect(() => {
    if (!isPreview) return undefined;
    if (!document.getElementById(STYLE_ID)) {
      const style = document.createElement('style');
      style.id = STYLE_ID;
      style.textContent = CSS;
      document.head.appendChild(style);
    }
    const root = document.documentElement;
    if (!enabled) {
      delete root.dataset.designSelect;
      return undefined;
    }
    root.dataset.designSelect = '1';

    const send = (message) => window.parent.postMessage(message, window.location.origin);
    const findTarget = (node) => (node instanceof Element ? node.closest('[data-design-id]') : null);
    let dragId = null;
    let dropTarget = null;
    const badge = document.createElement('div');
    badge.className = 'sukran-select-badge';
    badge.style.display = 'none';
    document.body.appendChild(badge);

    const clearDrop = () => {
      dropTarget?.classList.remove('sukran-drop-before', 'sukran-drop-after');
      dropTarget = null;
    };

    const onMouseOver = (event) => {
      const target = findTarget(event.target);
      if (!target) {
        badge.style.display = 'none';
        return;
      }
      const rect = target.getBoundingClientRect();
      badge.textContent = target.dataset.designLabel || target.dataset.designId;
      badge.style.display = 'block';
      badge.style.left = `${Math.max(4, rect.left + 6)}px`;
      badge.style.top = `${Math.max(4, rect.top + 6)}px`;
    };

    const onClick = (event) => {
      const target = findTarget(event.target);
      event.preventDefault();
      event.stopPropagation();
      if (target) send({ type: PREVIEW_SELECT, id: target.dataset.designId });
    };

    const onMouseDown = (event) => {
      const target = findTarget(event.target);
      const id = target?.dataset.designId ?? '';
      if (target && (id.startsWith('section:') || id.startsWith('block:'))) target.draggable = true;
    };

    const onDragStart = (event) => {
      const target = findTarget(event.target);
      if (!target) return;
      dragId = target.dataset.designId;
      target.classList.add('sukran-dragging');
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', dragId);
      badge.style.display = 'none';
    };

    const onDragOver = (event) => {
      if (!dragId) return;
      // İç içe işaretli öğelerde aynı listeden en yakın üst öğe hedef alınır.
      let target = findTarget(event.target);
      while (target && !sameList(target.dataset.designId, dragId)) target = findTarget(target.parentElement);
      if (!target || target.dataset.designId === dragId) {
        clearDrop();
        return;
      }
      event.preventDefault();
      const rect = target.getBoundingClientRect();
      const position = event.clientY < rect.top + rect.height / 2 ? 'before' : 'after';
      if (dropTarget !== target) clearDrop();
      dropTarget = target;
      target.classList.toggle('sukran-drop-before', position === 'before');
      target.classList.toggle('sukran-drop-after', position === 'after');
    };

    const onDrop = (event) => {
      if (!dragId || !dropTarget) return;
      event.preventDefault();
      const position = dropTarget.classList.contains('sukran-drop-after') ? 'after' : 'before';
      send({ type: PREVIEW_MOVE, from: dragId, to: dropTarget.dataset.designId, position });
      clearDrop();
    };

    const onDragEnd = () => {
      document.querySelectorAll('.sukran-dragging').forEach((node) => node.classList.remove('sukran-dragging'));
      document.querySelectorAll('[data-design-id][draggable="true"]').forEach((node) => {
        node.draggable = false;
      });
      clearDrop();
      dragId = null;
    };

    document.addEventListener('mouseover', onMouseOver, true);
    document.addEventListener('click', onClick, true);
    document.addEventListener('mousedown', onMouseDown, true);
    document.addEventListener('dragstart', onDragStart, true);
    document.addEventListener('dragover', onDragOver, true);
    document.addEventListener('drop', onDrop, true);
    document.addEventListener('dragend', onDragEnd, true);
    return () => {
      document.removeEventListener('mouseover', onMouseOver, true);
      document.removeEventListener('click', onClick, true);
      document.removeEventListener('mousedown', onMouseDown, true);
      document.removeEventListener('dragstart', onDragStart, true);
      document.removeEventListener('dragover', onDragOver, true);
      document.removeEventListener('drop', onDrop, true);
      document.removeEventListener('dragend', onDragEnd, true);
      badge.remove();
      delete root.dataset.designSelect;
    };
  }, [enabled, isPreview]);

  // Seçili parçayı vurgula (tasarım her değiştiğinde DOM yenilenebilir).
  useEffect(() => {
    if (!isPreview) return undefined;
    const timer = setTimeout(() => {
      document.querySelectorAll('[data-design-selected]').forEach((node) => node.removeAttribute('data-design-selected'));
      if (!enabled || !selected) return;
      const node = document.querySelector(`[data-design-id="${window.CSS.escape(selected)}"]`);
      node?.setAttribute('data-design-selected', '');
    }, 50);
    return () => clearTimeout(timer);
  }, [design, enabled, selected, isPreview]);

  return null;
}
