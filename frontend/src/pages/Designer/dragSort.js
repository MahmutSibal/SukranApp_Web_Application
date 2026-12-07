import { useState } from 'react';

/** Paletten sürüklenen yeni blok türünün veri tipi. */
export const BLOCK_DRAG_TYPE = 'application/x-sukran-block';
const ITEM_DRAG_TYPE = 'application/x-sukran-item';

export function moveItem(list, from, to) {
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to > from ? to - 1 : to, 0, item);
  return next;
}

/**
 * Listeyi tut-sürükle ile sıralama. Her liste kendi kimliğini taşır; başka listeye bırakılan
 * öğe dikkate alınmaz. onInsert verilirse paletten sürüklenen blok türü araya eklenir.
 *
 * Kullanım: const drag = useDragSort(list, onChange, { onInsert });
 *   <div {...drag.itemProps(index)}> <span {...drag.handleProps(index)} /> ... </div>
 *   drag.indicator(index) → 'before' | 'after' | null (çizgi göstermek için)
 */
export function useDragSort(list, onChange, { onInsert } = {}) {
  const [listId] = useState(() => Math.random().toString(36).slice(2));
  const [dragIndex, setDragIndex] = useState(-1);
  const [over, setOver] = useState(null); // { index, position }

  const reset = () => {
    setDragIndex(-1);
    setOver(null);
  };

  const accepts = (event) => {
    const types = [...(event.dataTransfer?.types ?? [])];
    return (dragIndex >= 0 && types.includes(ITEM_DRAG_TYPE)) || (onInsert && types.includes(BLOCK_DRAG_TYPE));
  };

  const dropAt = (event, index, position) => {
    event.preventDefault();
    const target = position === 'after' ? index + 1 : index;
    const blockType = event.dataTransfer.getData(BLOCK_DRAG_TYPE);
    if (blockType && onInsert) {
      onInsert(blockType, target);
    } else if (event.dataTransfer.getData(ITEM_DRAG_TYPE) === listId && dragIndex >= 0) {
      if (target !== dragIndex && target !== dragIndex + 1) onChange(moveItem(list, dragIndex, target));
    }
    reset();
  };

  return {
    dragging: dragIndex,
    handleProps: (index) => ({
      draggable: true,
      onDragStart: (event) => {
        event.stopPropagation();
        event.dataTransfer.effectAllowed = 'move';
        event.dataTransfer.setData(ITEM_DRAG_TYPE, listId);
        const row = event.currentTarget.closest('[data-drag-row]');
        if (row) event.dataTransfer.setDragImage(row, 20, 20);
        setDragIndex(index);
      },
      onDragEnd: reset,
      title: 'Tutup sürükleyin',
      className: 'flex h-7 w-6 flex-shrink-0 cursor-grab items-center justify-center text-[#59635D] active:cursor-grabbing',
    }),
    itemProps: (index) => ({
      'data-drag-row': true,
      onDragOver: (event) => {
        if (!accepts(event)) return;
        event.preventDefault();
        event.stopPropagation();
        const rect = event.currentTarget.getBoundingClientRect();
        const position = event.clientY < rect.top + rect.height / 2 ? 'before' : 'after';
        if (over?.index !== index || over?.position !== position) setOver({ index, position });
      },
      onDragLeave: (event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOver((current) => (current?.index === index ? null : current));
      },
      onDrop: (event) => {
        if (!accepts(event)) return;
        event.stopPropagation();
        const rect = event.currentTarget.getBoundingClientRect();
        dropAt(event, index, event.clientY < rect.top + rect.height / 2 ? 'before' : 'after');
      },
    }),
    /** Boş listeye veya listenin sonuna bırakma alanı. */
    endZoneProps: () => ({
      onDragOver: (event) => {
        if (!accepts(event)) return;
        event.preventDefault();
        setOver({ index: list.length, position: 'before' });
      },
      onDragLeave: () => setOver(null),
      onDrop: (event) => {
        if (!accepts(event)) return;
        dropAt(event, list.length, 'before');
      },
    }),
    endActive: over?.index === list.length,
    indicator: (index) => (over?.index === index ? over.position : null),
  };
}

/** Bırakma çizgisi sınıfları (öğenin üstünde veya altında mavi çizgi). */
export function indicatorClass(position) {
  if (position === 'before') return 'shadow-[inset_0_3px_0_0_#2563EB]';
  if (position === 'after') return 'shadow-[inset_0_-3px_0_0_#2563EB]';
  return '';
}
