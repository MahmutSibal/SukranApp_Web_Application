import { useId, useMemo, useState } from 'react';

import { isSafeImage, isSafeLink } from '../../siteDesign/safeUrl.js';
import { indicatorClass, useDragSort } from './dragSort.js';
import MediaLibrary from './MediaLibrary.jsx';

const inputClass =
  'w-full rounded-lg border border-[#DFE4E0] bg-white px-3 py-2 text-sm text-[#191C1D] outline-none transition focus:border-[#06402B] focus:ring-2 focus:ring-[#06402B]/15';

/** index.html'de yüklü Material Symbols simgeleri (yalnızca bunlar görünür). */
function availableIcons() {
  const href = document.querySelector('link[data-icon-font]')?.getAttribute('href') ?? '';
  const match = href.match(/icon_names=([^&]+)/);
  return match ? decodeURIComponent(match[1]).split(',').filter(Boolean) : [];
}

function Label({ field, children }) {
  return (
    <label className="block space-y-1.5">
      <span className="flex items-center justify-between gap-2 text-xs font-semibold text-[#404943]">
        {field.l}
      </span>
      {children}
      {field.hint && <span className="block text-[11px] leading-4 text-[#59635D]">{field.hint}</span>}
    </label>
  );
}

function ColorField({ field, value, onChange }) {
  const [text, setText] = useState(value ?? '');
  const shown = text.toUpperCase() === String(value ?? '').toUpperCase() ? text : value ?? '';
  return (
    <Label field={field}>
      <div className="flex items-center gap-2">
        <input
          type="color"
          value={/^#[0-9a-fA-F]{6}$/.test(value ?? '') ? value : '#000000'}
          onChange={(event) => {
            setText(event.target.value.toUpperCase());
            onChange(event.target.value.toUpperCase());
          }}
          className="h-10 w-12 cursor-pointer rounded-lg border border-[#DFE4E0] bg-white p-1"
          aria-label={field.l}
        />
        <input
          className={`${inputClass} font-mono uppercase`}
          value={shown}
          maxLength={7}
          onChange={(event) => {
            const next = event.target.value.trim();
            setText(next);
            if (/^#[0-9a-fA-F]{6}$/.test(next)) onChange(next.toUpperCase());
          }}
        />
      </div>
    </Label>
  );
}

function RangeField({ field, value, onChange }) {
  const number = Number(value ?? field.min ?? 0);
  return (
    <Label field={field}>
      <div className="flex items-center gap-3">
        <input
          type="range"
          min={field.min}
          max={field.max}
          step={field.step ?? 1}
          value={number}
          onChange={(event) => onChange(Number(event.target.value))}
          className="flex-1 accent-[#06402B]"
        />
        <span className="w-16 rounded-md bg-[#F3F4F5] px-2 py-1 text-center text-xs font-semibold text-[#191C1D]">
          {number}
          {field.unit ?? ''}
        </span>
      </div>
    </Label>
  );
}

function SelectField({ field, value, onChange }) {
  return (
    <Label field={field}>
      <select
        className={inputClass}
        value={value ?? ''}
        onChange={(event) => onChange(field.number ? Number(event.target.value) : event.target.value)}
        style={field.font ? { fontFamily: `'${value}', sans-serif` } : undefined}
      >
        {field.options.map(([optionValue, label]) => (
          <option key={optionValue} value={optionValue}>
            {label}
          </option>
        ))}
      </select>
    </Label>
  );
}

function ToggleField({ field, value, onChange }) {
  return (
    <div className="flex items-start justify-between gap-3 rounded-lg border border-[#DFE4E0] bg-white px-3 py-2.5">
      <div>
        <span className="block text-sm font-medium text-[#191C1D]">{field.l}</span>
        {field.hint && <span className="block text-[11px] text-[#59635D]">{field.hint}</span>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={Boolean(value)}
        aria-label={field.l}
        onClick={() => onChange(!value)}
        className={`relative h-6 w-11 flex-shrink-0 rounded-full transition ${value ? 'bg-[#06402B]' : 'bg-[#C0C9C1]'}`}
      >
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${value ? 'left-[22px]' : 'left-0.5'}`} />
      </button>
    </div>
  );
}

function LinkField({ field, value, onChange, pages }) {
  const invalid = value && !isSafeLink(value);
  const listId = useId();
  return (
    <Label field={field}>
      <input
        className={`${inputClass} ${invalid ? 'border-[#BA1A1A] focus:border-[#BA1A1A]' : ''}`}
        value={value ?? ''}
        list={listId}
        placeholder="/sayfa, #bolum, https://..."
        onChange={(event) => onChange(event.target.value)}
      />
      <datalist id={listId}>
        {pages.map(([path, label]) => (
          <option key={path} value={path}>
            {label}
          </option>
        ))}
      </datalist>
      {invalid && (
        <span className="block text-[11px] text-[#BA1A1A]">Geçersiz bağlantı. /yol, #çapa, https://, mailto: veya tel: kullanın.</span>
      )}
    </Label>
  );
}

function ImageField({ field, value, onChange }) {
  const [open, setOpen] = useState(false);
  const valid = isSafeImage(value);
  return (
    <Label field={field}>
      <div className="flex items-center gap-3 rounded-lg border border-[#DFE4E0] bg-white p-2">
        <div className="flex h-14 w-20 flex-shrink-0 items-center justify-center overflow-hidden rounded-md bg-[#F3F4F5]">
          {valid ? (
            <img src={value} alt="" className="h-full w-full object-cover" />
          ) : (
            <span className="material-symbols-outlined text-[#59635D]">image</span>
          )}
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <input
            className={`${inputClass} py-1.5 text-xs`}
            value={value ?? ''}
            placeholder="/images/... veya https://..."
            onChange={(event) => onChange(event.target.value)}
          />
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="rounded-md bg-[#06402B] px-2.5 py-1 text-xs font-semibold text-white"
            >
              Medyadan seç
            </button>
            {value && (
              <button type="button" onClick={() => onChange('')} className="rounded-md px-2 py-1 text-xs text-[#BA1A1A]">
                Kaldır
              </button>
            )}
          </div>
        </div>
      </div>
      {open && (
        <MediaLibrary
          picker
          onClose={() => setOpen(false)}
          onPick={(url) => {
            onChange(url);
            setOpen(false);
          }}
        />
      )}
    </Label>
  );
}

function IconField({ field, value, onChange }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const icons = useMemo(() => availableIcons(), []);
  const filtered = icons.filter((icon) => icon.includes(query.trim().toLowerCase()));
  return (
    <Label field={field}>
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        className={`${inputClass} flex items-center gap-2 text-left`}
      >
        <span className="material-symbols-outlined text-[#06402B]">{value || 'help'}</span>
        <span className="flex-1 truncate text-xs">{value || 'Simge seçin'}</span>
        <span className="material-symbols-outlined text-base text-[#59635D]">expand_more</span>
      </button>
      {open && (
        <div className="mt-2 rounded-lg border border-[#DFE4E0] bg-white p-2 shadow-lg">
          <input
            className={`${inputClass} mb-2 py-1.5 text-xs`}
            placeholder="Ara (ör. star, payments)"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            autoFocus
          />
          <div className="grid max-h-48 grid-cols-6 gap-1 overflow-y-auto">
            {filtered.map((icon) => (
              <button
                type="button"
                key={icon}
                title={icon}
                onClick={() => {
                  onChange(icon);
                  setOpen(false);
                }}
                className={`flex h-9 items-center justify-center rounded-md hover:bg-[#06402B]/10 ${value === icon ? 'bg-[#06402B] text-white' : 'text-[#191C1D]'}`}
              >
                <span className="material-symbols-outlined text-[20px]">{icon}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </Label>
  );
}

function moveItem(list, from, to) {
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

function ListField({ field, value, onChange, pages }) {
  const list = Array.isArray(value) ? value : [];
  const [openIndex, setOpenIndex] = useState(-1);
  const drag = useDragSort(list, (next) => {
    onChange(next);
    setOpenIndex(-1);
  });
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-[#404943]">
          {field.l} <span className="font-normal text-[#59635D]">({list.length})</span>
        </span>
        <button
          type="button"
          onClick={() => {
            onChange([...list, structuredClone(field.newItem)]);
            setOpenIndex(list.length);
          }}
          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-[#06402B] hover:bg-[#06402B]/10"
        >
          <span className="material-symbols-outlined text-base">add</span>
          Ekle
        </button>
      </div>
      {list.map((item, index) => {
        const isOpen = openIndex === index;
        const title = item?.[field.title] || `${index + 1}. öğe`;
        return (
          <div
            key={index}
            {...drag.itemProps(index)}
            className={`overflow-hidden rounded-lg border border-[#DFE4E0] bg-white ${drag.dragging === index ? 'opacity-40' : ''} ${indicatorClass(drag.indicator(index))}`}
          >
            <div className="flex items-center gap-1 px-1.5 py-1.5">
              <span {...drag.handleProps(index)}>
                <span className="material-symbols-outlined text-[18px]">drag_indicator</span>
              </span>
              <button
                type="button"
                onClick={() => setOpenIndex(isOpen ? -1 : index)}
                className="flex min-w-0 flex-1 items-center gap-2 text-left"
              >
                {item?.icon && <span className="material-symbols-outlined text-lg text-[#06402B]">{item.icon}</span>}
                <span className="truncate text-sm text-[#191C1D]">{title}</span>
              </button>
              <IconButton icon="chevron_left" label="Yukarı taşı" className="rotate-90" disabled={index === 0} onClick={() => onChange(moveItem(list, index, index - 1))} />
              <IconButton icon="chevron_right" label="Aşağı taşı" className="rotate-90" disabled={index === list.length - 1} onClick={() => onChange(moveItem(list, index, index + 1))} />
              <IconButton icon="content_copy" label="Çoğalt" onClick={() => onChange([...list.slice(0, index + 1), structuredClone(item), ...list.slice(index + 1)])} />
              <IconButton icon="delete" label="Sil" danger onClick={() => onChange(list.filter((_, i) => i !== index))} />
            </div>
            {isOpen && (
              <div className="space-y-3 border-t border-[#DFE4E0] bg-[#F8F9FA] p-3">
                <FieldList
                  schema={field.item}
                  value={item}
                  pages={pages}
                  onChange={(nextItem) => onChange(list.map((current, i) => (i === index ? nextItem : current)))}
                />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function IconButton({ icon, label, onClick, disabled, danger, className = '' }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={`flex h-7 w-7 items-center justify-center rounded-md transition disabled:opacity-30 ${danger ? 'text-[#BA1A1A] hover:bg-[#BA1A1A]/10' : 'text-[#404943] hover:bg-[#06402B]/10'}`}
    >
      <span className={`material-symbols-outlined text-[18px] ${className}`}>{icon}</span>
    </button>
  );
}

/** Şemaya göre form alanlarını çizer; value bir nesnedir, onChange yeni nesneyi alır. */
export function FieldList({ schema, value, onChange, pages = [] }) {
  const object = value ?? {};
  const set = (key, next) => onChange({ ...object, [key]: next });
  return (
    <div className="space-y-3">
      {schema.map((field, index) => {
        if (field.group) {
          return (
            <h4 key={`g-${index}`} className="pt-3 text-[11px] font-bold uppercase tracking-wider text-[#59635D]">
              {field.group}
            </h4>
          );
        }
        if (field.note) {
          return (
            <p key={`n-${index}`} className="rounded-lg bg-[#FFF8E1] px-3 py-2 text-xs text-[#574500]">
              {field.note}
            </p>
          );
        }
        const props = { field, value: object[field.k], onChange: (next) => set(field.k, next), pages };
        switch (field.t) {
          case 'textarea':
            return (
              <Label key={field.k} field={field}>
                <textarea
                  className={`${inputClass} resize-y`}
                  rows={field.rows ?? 3}
                  value={object[field.k] ?? ''}
                  onChange={(event) => set(field.k, event.target.value)}
                />
              </Label>
            );
          case 'color':
            return <ColorField key={field.k} {...props} />;
          case 'range':
            return <RangeField key={field.k} {...props} />;
          case 'select':
            return <SelectField key={field.k} {...props} />;
          case 'toggle':
            return <ToggleField key={field.k} {...props} />;
          case 'link':
            return <LinkField key={field.k} {...props} />;
          case 'image':
            return <ImageField key={field.k} {...props} />;
          case 'icon':
            return <IconField key={field.k} {...props} />;
          case 'list':
            return <ListField key={field.k} {...props} />;
          default:
            return (
              <Label key={field.k} field={field}>
                <input className={inputClass} value={object[field.k] ?? ''} onChange={(event) => set(field.k, event.target.value)} />
              </Label>
            );
        }
      })}
    </div>
  );
}
