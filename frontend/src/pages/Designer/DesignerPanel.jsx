import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';

import { ROLES } from '../../api/auth.js';
import { siteDesignApi } from '../../api/siteDesign.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { BLOCK_LABELS, BLOCK_TEMPLATES, DEFAULT_DESIGN, HOME_SECTIONS, newPage } from '../../siteDesign/defaultDesign.js';
import { BUILTIN_PAGES } from '../../siteDesign/pageDefaults.js';
import { resolveDesign } from '../../siteDesign/theme.js';
import { FieldList, IconButton } from './fields.jsx';
import { BLOCK_DRAG_TYPE, indicatorClass, moveItem, useDragSort } from './dragSort.js';
import MediaLibrary from './MediaLibrary.jsx';
import PreviewFrame from './PreviewFrame.jsx';
import {
  AUTH_SCHEMAS,
  AUTH_SCREENS,
  BLOCK_SCHEMAS,
  BUILTIN_SCHEMAS,
  DEVICES,
  FOOTER_SCHEMA,
  HEADER_SCHEMA,
  HOME_SCHEMAS,
  PAGE_SCHEMA,
  PREVIEW_PAGES,
  SITE_SCHEMA,
  THEME_PRESETS,
  THEME_SCHEMA,
} from './schemas.js';

/**
 * Tasarımcı paneli (WordPress benzeri site düzenleyici).
 * Sol: düzenleme sekmeleri. Sağ: canlı önizleme (taslak, sitede görünmez).
 * Kaydet → taslak sunucuda saklanır. Onaya Gönder → SuperAdmin onaylayınca site değişir.
 */

const TABS = [
  ['theme', 'light', 'Tema'],
  ['header', 'web', 'Site ve Menü'],
  ['home', 'home', 'Ana Sayfa'],
  ['builtin', 'description', 'Hazır Sayfalar'],
  ['pages', 'article', 'Özel Sayfalar'],
  ['auth', 'login', 'Giriş ve Kayıt'],
  ['footer', 'subject', 'Alt Bilgi'],
  ['media', 'image', 'Medya'],
  ['versions', 'history', 'Sürümler'],
];

const HISTORY_LIMIT = 60;
const AUTOSAVE_MS = 20_000;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function slugify(text) {
  const map = { ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u' };
  return String(text)
    .toLocaleLowerCase('tr-TR')
    .replace(/[çğıöşü]/g, (ch) => map[ch])
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

function formatDate(value) {
  if (!value) return '-';
  return new Date(value).toLocaleString('tr-TR', { dateStyle: 'medium', timeStyle: 'short' });
}

function errorText(error, fallback) {
  const errors = error?.body?.errors;
  if (Array.isArray(errors) && errors.length) return errors.join(' ');
  return error?.body?.detail || error?.body?.title || error?.message || fallback;
}

function Section({ title, children, actions, id }) {
  return (
    <section id={id} className="scroll-mt-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-[#191C1D]">{title}</h3>
        {actions}
      </div>
      {children}
    </section>
  );
}

function SmallButton({ children, onClick, icon, tone = 'default', disabled }) {
  const tones = {
    default: 'border border-[#DFE4E0] bg-white text-[#191C1D] hover:bg-[#F3F4F5]',
    brand: 'bg-[#06402B] text-white hover:brightness-110',
    danger: 'border border-[#FFDAD6] bg-white text-[#BA1A1A] hover:bg-[#FFDAD6]/40',
  };
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition disabled:opacity-50 ${tones[tone]}`}
    >
      {icon && <span className="material-symbols-outlined text-base">{icon}</span>}
      {children}
    </button>
  );
}

/** Ana sayfa bölümlerinin sırası ve görünürlüğü (tut-sürükle). */
function SectionOrderList({ order, hidden, selected, onSelect, onOrder, onToggle, sections = HOME_SECTIONS }) {
  const drag = useDragSort(order, onOrder);
  return (
    <div className="space-y-1.5">
      {order.map((key, index) => {
        const meta = sections.find((section) => section.key === key);
        if (!meta) return null;
        const isHidden = hidden.has(key);
        return (
          <div
            key={key}
            {...drag.itemProps(index)}
            className={`flex items-center gap-1 rounded-lg border bg-white px-1.5 py-1.5 ${selected === key ? 'border-[#06402B] ring-1 ring-[#06402B]' : 'border-[#DFE4E0]'} ${drag.dragging === index ? 'opacity-40' : ''} ${indicatorClass(drag.indicator(index))}`}
          >
            <span {...drag.handleProps(index)}>
              <span className="material-symbols-outlined text-[18px]">drag_indicator</span>
            </span>
            <button type="button" onClick={() => onSelect(key)} className={`flex-1 text-left text-sm ${isHidden ? 'text-[#59635D] line-through' : ''}`}>
              {meta.label}
            </button>
            <IconButton icon={isHidden ? 'visibility_off' : 'visibility'} label={isHidden ? 'Göster' : 'Gizle'} onClick={() => onToggle(key)} />
          </div>
        );
      })}
    </div>
  );
}

/** Özel sayfa listesi (tut-sürükle ile menü sırası da değişir). */
function PageList({ pages, selectedIndex, onSelect, onChange, onDuplicate, onDelete }) {
  const drag = useDragSort(pages, onChange);
  return (
    <div className="space-y-1.5">
      {pages.map((item, index) => (
        <div
          key={`${item.slug}-${index}`}
          {...drag.itemProps(index)}
          className={`flex items-center gap-1 rounded-lg border bg-white px-1.5 py-1.5 ${selectedIndex === index ? 'border-[#06402B] ring-1 ring-[#06402B]' : 'border-[#DFE4E0]'} ${drag.dragging === index ? 'opacity-40' : ''} ${indicatorClass(drag.indicator(index))}`}
        >
          <span {...drag.handleProps(index)}>
            <span className="material-symbols-outlined text-[18px]">drag_indicator</span>
          </span>
          <button type="button" onClick={() => onSelect(index)} className="min-w-0 flex-1 text-left">
            <span className="block truncate text-sm font-medium">{item.title}</span>
            <span className="block truncate text-[11px] text-[#59635D]">
              /sayfa/{item.slug} · {item.published ? 'Yayında' : 'Gizli'}
              {item.showInNav ? ' · Menüde' : ''}
            </span>
          </button>
          <IconButton icon="content_copy" label="Çoğalt" onClick={() => onDuplicate(index)} />
          <IconButton icon="delete" label="Sil" danger onClick={() => onDelete(index)} />
        </div>
      ))}
    </div>
  );
}

/** Blok paleti: tıklayınca sona ekler, sürükleyince istenen yere bırakılır. */
function BlockPalette({ onAdd, onClose }) {
  return (
    <div className="rounded-xl border border-[#DFE4E0] bg-white p-3">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-xs font-semibold text-[#404943]">Tıklayın veya listeye sürükleyin</span>
        <IconButton icon="close" label="Kapat" onClick={onClose} />
      </div>
      <div className="grid grid-cols-2 gap-2">
        {Object.entries(BLOCK_LABELS).map(([type, label]) => (
          <button
            type="button"
            key={type}
            draggable
            onDragStart={(event) => {
              event.dataTransfer.effectAllowed = 'copy';
              event.dataTransfer.setData(BLOCK_DRAG_TYPE, type);
            }}
            onClick={() => onAdd(type)}
            className="flex cursor-grab items-center gap-1.5 rounded-lg border border-[#DFE4E0] px-2.5 py-2 text-left text-xs font-medium text-[#191C1D] hover:border-[#06402B] hover:bg-[#06402B]/5 active:cursor-grabbing"
          >
            <span className="material-symbols-outlined text-[16px] text-[#59635D]">drag_indicator</span>
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Blok listesi düzenleyicisi (özel sayfalar ve ana sayfa ek blokları). Bloklar tut-sürükle ile sıralanır. */
function BlockEditor({ blocks, onChange, pages, openIndex: controlledOpen, onOpenChange }) {
  const list = Array.isArray(blocks) ? blocks : [];
  const [localOpen, setLocalOpen] = useState(-1);
  const openIndex = controlledOpen ?? localOpen;
  const setOpenIndex = onOpenChange ?? setLocalOpen;
  const [adding, setAdding] = useState(false);

  const insert = (type, at) => {
    const next = [...list];
    next.splice(at, 0, structuredClone(BLOCK_TEMPLATES[type]));
    onChange(next);
    setOpenIndex(at);
  };
  const drag = useDragSort(
    list,
    (next) => {
      onChange(next);
      setOpenIndex(-1);
    },
    { onInsert: insert },
  );

  return (
    <div className="space-y-2">
      {list.map((block, index) => {
        const isOpen = openIndex === index;
        const schema = BLOCK_SCHEMAS[block.type] ?? [];
        return (
          <div
            key={index}
            {...drag.itemProps(index)}
            className={`overflow-hidden rounded-xl border bg-white transition ${isOpen ? 'border-[#06402B]' : 'border-[#DFE4E0]'} ${drag.dragging === index ? 'opacity-40' : ''} ${indicatorClass(drag.indicator(index))}`}
          >
            <div className="flex items-center gap-1 px-1.5 py-2">
              <span {...drag.handleProps(index)}>
                <span className="material-symbols-outlined text-[18px]">drag_indicator</span>
              </span>
              <button type="button" onClick={() => setOpenIndex(isOpen ? -1 : index)} className="flex min-w-0 flex-1 items-center gap-2 text-left">
                <span className="rounded-md bg-[#06402B]/10 px-2 py-0.5 text-[10px] font-bold uppercase text-[#06402B]">
                  {BLOCK_LABELS[block.type] ?? block.type}
                </span>
                <span className={`truncate text-sm ${block.hidden ? 'text-[#59635D] line-through' : 'text-[#191C1D]'}`}>
                  {block.title || block.text?.slice(0, 40) || ''}
                </span>
              </button>
              <IconButton
                icon={block.hidden ? 'visibility_off' : 'visibility'}
                label={block.hidden ? 'Göster' : 'Gizle'}
                onClick={() => onChange(list.map((b, i) => (i === index ? { ...b, hidden: !b.hidden } : b)))}
              />
              <IconButton icon="content_copy" label="Çoğalt" onClick={() => onChange([...list.slice(0, index + 1), structuredClone(block), ...list.slice(index + 1)])} />
              <IconButton
                icon="delete"
                label="Sil"
                danger
                onClick={() => {
                  if (window.confirm('Blok silinsin mi?')) {
                    onChange(list.filter((_, i) => i !== index));
                    setOpenIndex(-1);
                  }
                }}
              />
            </div>
            {isOpen && (
              <div className="border-t border-[#DFE4E0] bg-[#F8F9FA] p-3">
                {schema.length === 0 ? (
                  <p className="text-xs text-[#59635D]">Bu bloğun ayarı yok.</p>
                ) : (
                  <FieldList
                    schema={schema}
                    value={block}
                    pages={pages}
                    onChange={(next) => onChange(list.map((b, i) => (i === index ? next : b)))}
                  />
                )}
              </div>
            )}
          </div>
        );
      })}

      <div
        {...drag.endZoneProps()}
        className={`rounded-xl border-2 border-dashed px-3 py-3 text-center text-xs transition ${drag.endActive ? 'border-[#2563EB] bg-[#2563EB]/5 text-[#2563EB]' : 'border-[#C0C9C1] text-[#59635D]'}`}
      >
        {list.length === 0 ? 'Henüz blok yok. Paletten bir blok sürükleyip buraya bırakın.' : 'Sona eklemek için buraya bırakın'}
      </div>

      {adding ? (
        <BlockPalette onAdd={(type) => insert(type, list.length)} onClose={() => setAdding(false)} />
      ) : (
        <button
          type="button"
          onClick={() => setAdding(true)}
          className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#06402B] py-2.5 text-sm font-semibold text-white hover:brightness-110"
        >
          <span className="material-symbols-outlined text-lg">add</span>
          Blok ekle
        </button>
      )}
    </div>
  );
}

export default function DesignerPanel() {
  const toast = useToast();
  const { user, logout } = useAuth();
  const isAdmin = user?.role === ROLES.SuperAdmin;

  const [workspace, setWorkspace] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [doc, setDoc] = useState(null);
  const [savedJson, setSavedJson] = useState('');
  const [past, setPast] = useState([]);
  const [future, setFuture] = useState([]);
  const [busy, setBusy] = useState('');
  const [lastSavedAt, setLastSavedAt] = useState(null);

  const [tab, setTab] = useState('theme');
  const [homeSection, setHomeSection] = useState('hero');
  const [pageIndex, setPageIndex] = useState(-1);
  const [device, setDevice] = useState('desktop');
  const [previewPath, setPreviewPath] = useState('/');
  const [compare, setCompare] = useState(null); // { label, json } → önizlemede taslak yerine bu gösterilir
  const [submitOpen, setSubmitOpen] = useState(false);
  const [submitNote, setSubmitNote] = useState('');
  const [newPageTitle, setNewPageTitle] = useState('');
  const [selectMode, setSelectMode] = useState(true);
  const [homeBlockOpen, setHomeBlockOpen] = useState(-1);
  const [pageBlockOpen, setPageBlockOpen] = useState(-1);
  const [headerFocus, setHeaderFocus] = useState(null);
  const [builtinKey, setBuiltinKey] = useState('services');
  const [builtinSection, setBuiltinSection] = useState('hero');
  const [builtinBlockOpen, setBuiltinBlockOpen] = useState(-1);
  const [authScreen, setAuthScreen] = useState('login');
  const [footerBlockOpen, setFooterBlockOpen] = useState(-1);
  const importRef = useRef(null);

  const json = useMemo(() => (doc ? JSON.stringify(doc) : ''), [doc]);
  const dirty = doc !== null && json !== savedJson;

  const loadWorkspace = useCallback(async () => {
    try {
      const data = await siteDesignApi.getWorkspace();
      setWorkspace(data);
      return data;
    } catch (error) {
      setLoadError(errorText(error, 'Tasarım bilgisi alınamadı.'));
      return null;
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const first = setTimeout(() => loadWorkspace().then((data) => {
      if (cancelled) return;
      if (!data) return;
      // Taslak boşsa yayındaki tasarımdan başlanır.
      const source = data.draftJson && data.draftJson !== '{}' ? data.draftJson : data.publishedJson;
      const initial = resolveDesign(source);
      setDoc(initial);
      setSavedJson(data.draftJson && data.draftJson !== '{}' ? JSON.stringify(initial) : '');
      setLastSavedAt(data.draftUpdatedAt);
    }), 0);
    return () => {
      cancelled = true;
      clearTimeout(first);
    };
  }, [loadWorkspace]);

  /** Tüm düzenlemeler buradan geçer: geri al geçmişi tutulur. */
  const update = useCallback(
    (producer) => {
      setDoc((current) => {
        const next = typeof producer === 'function' ? producer(current) : producer;
        if (next === current) return current;
        setPast((items) => [...items.slice(-HISTORY_LIMIT + 1), current]);
        setFuture([]);
        return next;
      });
    },
    [],
  );

  const setPath = useCallback(
    (key, value) => update((current) => ({ ...current, [key]: value })),
    [update],
  );

  const undo = useCallback(() => {
    setPast((items) => {
      if (items.length === 0) return items;
      const previous = items[items.length - 1];
      setDoc((current) => {
        setFuture((f) => [current, ...f].slice(0, HISTORY_LIMIT));
        return previous;
      });
      return items.slice(0, -1);
    });
  }, []);

  const redo = useCallback(() => {
    setFuture((items) => {
      if (items.length === 0) return items;
      const [next, ...rest] = items;
      setDoc((current) => {
        setPast((p) => [...p, current].slice(-HISTORY_LIMIT));
        return next;
      });
      return rest;
    });
  }, []);

  const save = useCallback(
    async ({ quiet = false } = {}) => {
      if (!doc) return false;
      const snapshot = JSON.stringify(doc);
      setBusy('save');
      try {
        const result = await siteDesignApi.saveDraft(snapshot);
        setSavedJson(snapshot);
        setLastSavedAt(result?.savedAt ?? new Date().toISOString());
        if (!quiet) toast.success('Taslak kaydedildi. Site değişmedi; yayın için onaya gönderin.');
        return true;
      } catch (error) {
        toast.error(errorText(error, 'Taslak kaydedilemedi.'));
        return false;
      } finally {
        setBusy('');
      }
    },
    [doc, toast],
  );

  // Otomatik kayıt: değişiklikten 20 sn sonra.
  useEffect(() => {
    if (!dirty || busy) return undefined;
    const timer = setTimeout(() => save({ quiet: true }), AUTOSAVE_MS);
    return () => clearTimeout(timer);
  }, [dirty, busy, json, save]);

  useEffect(() => {
    const onKey = (event) => {
      const mod = event.ctrlKey || event.metaKey;
      if (!mod) return;
      const key = event.key.toLowerCase();
      if (key === 's') {
        event.preventDefault();
        save();
      } else if (key === 'z' && !event.shiftKey && !/^(INPUT|TEXTAREA)$/.test(event.target.tagName)) {
        event.preventDefault();
        undo();
      } else if ((key === 'y' || (key === 'z' && event.shiftKey)) && !/^(INPUT|TEXTAREA)$/.test(event.target.tagName)) {
        event.preventDefault();
        redo();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [save, undo, redo]);

  useEffect(() => {
    if (!dirty) return undefined;
    const onBeforeUnload = (event) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirty]);

  const submit = async () => {
    setBusy('submit');
    try {
      await siteDesignApi.submit(json, submitNote.trim());
      setSavedJson(json);
      setSubmitOpen(false);
      setSubmitNote('');
      toast.success('Tasarım onaya gönderildi. Platform yöneticisi onaylayınca sitede görünecek.');
      await loadWorkspace();
    } catch (error) {
      toast.error(errorText(error, 'Onaya gönderilemedi.'));
    } finally {
      setBusy('');
    }
  };

  const withdraw = async () => {
    if (!window.confirm('Onay bekleyen tasarım geri çekilsin mi? Taslağınız yerinde kalır.')) return;
    setBusy('withdraw');
    try {
      await siteDesignApi.withdraw();
      toast.success('Onay talebi geri çekildi.');
      await loadWorkspace();
    } catch (error) {
      toast.error(errorText(error, 'Geri çekilemedi.'));
    } finally {
      setBusy('');
    }
  };

  const previewVersion = async (version) => {
    try {
      const data = await siteDesignApi.getVersion(version);
      setCompare({ label: `Sürüm ${data.version}`, json: data.json, version: data.version });
    } catch (error) {
      toast.error(errorText(error, 'Sürüm alınamadı.'));
    }
  };

  const loadVersionToDraft = async (version) => {
    if (!window.confirm(`Sürüm ${version} taslağa yüklensin mi? Kaydedilmemiş değişiklikler geri al ile geri getirilebilir.`)) return;
    try {
      const data = await siteDesignApi.getVersion(version);
      update(resolveDesign(data.json));
      setCompare(null);
      toast.success(`Sürüm ${version} taslağa yüklendi. Kaydetmeyi unutmayın.`);
    } catch (error) {
      toast.error(errorText(error, 'Sürüm alınamadı.'));
    }
  };

  const restoreVersion = async (version) => {
    if (!window.confirm(`Sürüm ${version} hemen yayına alınsın mı? Site anında değişir.`)) return;
    try {
      await siteDesignApi.restore(version);
      toast.success(`Sürüm ${version} yeniden yayında.`);
      await loadWorkspace();
    } catch (error) {
      toast.error(errorText(error, 'Geri yüklenemedi.'));
    }
  };

  const exportDesign = () => {
    const blob = new Blob([JSON.stringify(doc, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `sukran-tasarim-${new Date().toISOString().slice(0, 10)}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const importDesign = async (file) => {
    if (!file) return;
    try {
      if (file.size > 400_000) throw new Error('Dosya çok büyük.');
      const parsed = JSON.parse(await file.text());
      update(resolveDesign(parsed));
      toast.success('Tasarım içe aktarıldı. Önizlemeyi kontrol edip kaydedin.');
    } catch {
      toast.error('Dosya okunamadı. Bu panelden dışa aktarılmış bir JSON dosyası seçin.');
    } finally {
      if (importRef.current) importRef.current.value = '';
    }
  };

  const linkOptions = useMemo(() => {
    const custom = (doc?.pages ?? []).map((page) => [`/sayfa/${page.slug}`, page.title]);
    return [...PREVIEW_PAGES, ['#paketler', 'Paketler bölümü'], ['#iletisim-formu', 'İletişim formu'], ...custom];
  }, [doc?.pages]);

  /** Önizlemede tıklanan parçanın düzenleyicisini açar. */
  const handleSelect = useCallback(
    (id) => {
      const reveal = (elementId) => setTimeout(() => document.getElementById(elementId)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
      if (id === 'header' || id === 'footer') {
        setTab(id);
        setHeaderFocus(id);
        return;
      }
      if (id.startsWith('auth:')) {
        setTab('auth');
        setAuthScreen(id.split(':')[1] === 'register' ? 'register' : 'login');
        return;
      }
      if (id === 'footer:top') {
        setTab('footer');
        setFooterBlockOpen(-1);
        reveal('designer-footer-blocks');
        return;
      }
      if (id.startsWith('section:') && id.includes('.')) {
        const [pageKey, sectionKey] = id.slice(8).split('.');
        setTab('builtin');
        setBuiltinKey(pageKey);
        setBuiltinSection(sectionKey);
        setBuiltinBlockOpen(-1);
        reveal('designer-builtin-editor');
        return;
      }
      if (id.startsWith('section:')) {
        setTab('home');
        setHomeSection(id.slice(8));
        setHomeBlockOpen(-1);
        reveal('designer-section-editor');
        return;
      }
      const cut = id.lastIndexOf(':');
      const scope = id.slice(0, cut);
      const index = Number(id.slice(cut + 1));
      if (scope === 'block:home') {
        setTab('home');
        setHomeBlockOpen(index);
        reveal('designer-home-blocks');
      } else if (scope === 'block:footer') {
        setTab('footer');
        setFooterBlockOpen(index);
        reveal('designer-footer-blocks');
      } else if (BUILTIN_PAGES.some((p) => scope === `block:${p.key}`)) {
        setTab('builtin');
        setBuiltinKey(scope.slice(6));
        setBuiltinBlockOpen(index);
        reveal('designer-builtin-blocks');
      } else if (scope.startsWith('block:page:')) {
        const slug = scope.slice('block:page:'.length);
        const found = (doc?.pages ?? []).findIndex((page) => page.slug === slug);
        if (found < 0) return;
        setTab('pages');
        setPageIndex(found);
        setPageBlockOpen(index);
        reveal('designer-page-blocks');
      }
    },
    [doc?.pages],
  );

  /** Önizlemede sürüklenip bırakılan bölüm veya bloğu yeni yerine taşır. */
  const handleMove = useCallback(
    ({ from, to, position }) => {
      update((current) => {
        if (from.startsWith('section:') && to.startsWith('section:') && from.includes('.')) {
          const [pageKey, fromKey] = from.slice(8).split('.');
          const [toPage, toKey] = to.slice(8).split('.');
          const meta = BUILTIN_PAGES.find((p) => p.key === pageKey);
          if (!meta || toPage !== pageKey) return current;
          const pageDesign = current[pageKey] ?? {};
          const order = [...new Set([...(pageDesign.sectionOrder ?? []), ...meta.sections.map((section) => section.key)])];
          const fromIndex = order.indexOf(fromKey);
          const toIndex = order.indexOf(toKey);
          if (fromIndex < 0 || toIndex < 0) return current;
          return { ...current, [pageKey]: { ...pageDesign, sectionOrder: moveItem(order, fromIndex, position === 'after' ? toIndex + 1 : toIndex) } };
        }
        if (from.startsWith('section:') && to.startsWith('section:')) {
          const order = [...new Set([...(current.home.sectionOrder ?? []), ...HOME_SECTIONS.map((section) => section.key)])];
          const fromIndex = order.indexOf(from.slice(8));
          const toIndex = order.indexOf(to.slice(8));
          if (fromIndex < 0 || toIndex < 0) return current;
          return { ...current, home: { ...current.home, sectionOrder: moveItem(order, fromIndex, position === 'after' ? toIndex + 1 : toIndex) } };
        }
        const split = (id) => [id.slice(0, id.lastIndexOf(':')), Number(id.slice(id.lastIndexOf(':') + 1))];
        const [fromScope, fromIndex] = split(from);
        const [toScope, toIndex] = split(to);
        if (fromScope !== toScope || !Number.isInteger(fromIndex) || !Number.isInteger(toIndex)) return current;
        const target = position === 'after' ? toIndex + 1 : toIndex;
        if (fromScope === 'block:home') {
          return { ...current, home: { ...current.home, extraBlocks: moveItem(current.home.extraBlocks ?? [], fromIndex, target) } };
        }
        if (fromScope === 'block:footer') {
          return { ...current, footer: { ...current.footer, topBlocks: moveItem(current.footer.topBlocks ?? [], fromIndex, target) } };
        }
        const builtin = BUILTIN_PAGES.find((p) => fromScope === `block:${p.key}`);
        if (builtin) {
          const pageDesign = current[builtin.key] ?? {};
          return { ...current, [builtin.key]: { ...pageDesign, extraBlocks: moveItem(pageDesign.extraBlocks ?? [], fromIndex, target) } };
        }
        if (fromScope.startsWith('block:page:')) {
          const slug = fromScope.slice('block:page:'.length);
          return {
            ...current,
            pages: (current.pages ?? []).map((page) => (page.slug === slug ? { ...page, blocks: moveItem(page.blocks ?? [], fromIndex, target) } : page)),
          };
        }
        return current;
      });
      setHomeBlockOpen(-1);
      setPageBlockOpen(-1);
      setBuiltinBlockOpen(-1);
      setFooterBlockOpen(-1);
    },
    [update],
  );

  if (loadError) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8F9FA] p-6 text-center">
        <div className="space-y-3">
          <p className="text-[#BA1A1A]">{loadError}</p>
          <Link to="/" className="text-sm font-semibold text-[#06402B] underline">
            Siteye dön
          </Link>
        </div>
      </div>
    );
  }

  if (!doc || !workspace) {
    return <div className="flex min-h-screen items-center justify-center bg-[#F8F9FA] text-[#59635D]">Tasarım yükleniyor...</div>;
  }

  const pending = Boolean(workspace.pendingJson);
  const rejected = workspace.lastReviewApproved === false && !pending;
  const pages = doc.pages ?? [];
  const page = pages[pageIndex];

  const setPages = (next) => setPath('pages', next);
  const updatePage = (index, next) => setPages(pages.map((p, i) => (i === index ? next : p)));

  const addPage = () => {
    const title = newPageTitle.trim();
    if (!title) return;
    setNewPageTitle('');
    let slug = slugify(title) || 'sayfa';
    let n = 2;
    while (pages.some((p) => p.slug === slug)) slug = `${slugify(title) || 'sayfa'}-${n++}`;
    setPages([...pages, newPage(slug, title.trim())]);
    setPageIndex(pages.length);
    setPreviewPath(`/sayfa/${slug}`);
  };

  const home = doc.home;
  const order = [...new Set([...(home.sectionOrder ?? []), ...HOME_SECTIONS.map((s) => s.key)])];
  const hidden = new Set(home.hidden ?? []);
  const setHome = (next) => setPath('home', next);

  const builtinMeta = BUILTIN_PAGES.find((p) => p.key === builtinKey);
  const builtinDoc = doc[builtinKey] ?? {};
  const builtinOrder = builtinMeta ? [...new Set([...(builtinDoc.sectionOrder ?? []), ...builtinMeta.sections.map((section) => section.key)])] : [];
  const builtinHidden = new Set(builtinDoc.hidden ?? []);
  const setBuiltin = (next) => setPath(builtinKey, next);

  const statusChip = pending ? (
    <span className="rounded-full bg-[#FED65B] px-3 py-1 text-xs font-semibold text-[#574500]">Onay bekliyor</span>
  ) : dirty ? (
    <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-white">Kaydedilmemiş değişiklik</span>
  ) : (
    <span className="rounded-full bg-white/15 px-3 py-1 text-xs text-white/80">
      {lastSavedAt ? `Kaydedildi · ${formatDate(lastSavedAt)}` : 'Yayındaki tasarım'}
    </span>
  );

  const previewJson = compare?.json ?? json;
  const selectedId =
    tab === 'home'
      ? homeBlockOpen >= 0
        ? `block:home:${homeBlockOpen}`
        : `section:${homeSection}`
      : tab === 'builtin'
        ? builtinBlockOpen >= 0
          ? `block:${builtinKey}:${builtinBlockOpen}`
          : `section:${builtinKey}.${builtinSection}`
      : tab === 'auth'
        ? `auth:${authScreen}`
      : tab === 'footer' && footerBlockOpen >= 0
        ? `block:footer:${footerBlockOpen}`
      : tab === 'pages' && page && pageBlockOpen >= 0
        ? `block:page:${page.slug}:${pageBlockOpen}`
        : tab === 'header' || tab === 'footer'
          ? headerFocus === tab
            ? tab
            : null
          : null;

  return (
    <div className="flex h-screen flex-col bg-[#F8F9FA] font-['Inter',sans-serif] text-[#191C1D]">
      {/* Üst çubuk */}
      <header className="flex flex-wrap items-center gap-3 bg-[#002819] px-4 py-2.5 text-white">
        <Link to="/" className="flex items-center gap-2" title="Siteye git">
          <img src="/sukranapp.webp?v=3" alt="" className="h-8 w-8 rounded-md bg-white object-contain" />
          <span className="hidden text-sm font-bold sm:inline">Tasarım Stüdyosu</span>
        </Link>
        {statusChip}
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <button type="button" onClick={undo} disabled={past.length === 0} title="Geri al (Ctrl+Z)" className="flex h-9 w-9 items-center justify-center rounded-lg hover:bg-white/10 disabled:opacity-30">
            <span className="material-symbols-outlined">undo</span>
          </button>
          <button type="button" onClick={redo} disabled={future.length === 0} title="Yinele (Ctrl+Y)" className="flex h-9 w-9 items-center justify-center rounded-lg hover:bg-white/10 disabled:opacity-30">
            <span className="material-symbols-outlined -scale-x-100">undo</span>
          </button>
          <button
            type="button"
            onClick={() => save()}
            disabled={busy !== '' || !dirty}
            className="rounded-lg border border-white/30 px-4 py-2 text-sm font-semibold hover:bg-white/10 disabled:opacity-40"
          >
            {busy === 'save' ? 'Kaydediliyor...' : 'Kaydet'}
          </button>
          {pending && (
            <button type="button" onClick={withdraw} disabled={busy !== ''} className="rounded-lg border border-[#FED65B]/60 px-4 py-2 text-sm font-semibold text-[#FED65B] hover:bg-white/10">
              Geri Çek
            </button>
          )}
          <button
            type="button"
            onClick={() => setSubmitOpen(true)}
            disabled={busy !== ''}
            className="rounded-lg bg-[#D4AF37] px-4 py-2 text-sm font-bold text-[#002819] hover:brightness-105 disabled:opacity-50"
          >
            {pending ? 'Yeniden Gönder' : 'Onaya Gönder'}
          </button>
          {isAdmin ? (
            <Link to="/super-admin/design" className="rounded-lg px-3 py-2 text-sm text-white/80 hover:bg-white/10">
              Onay ekranı
            </Link>
          ) : (
            <button type="button" onClick={logout} title="Çıkış" className="flex h-9 w-9 items-center justify-center rounded-lg hover:bg-white/10">
              <span className="material-symbols-outlined">logout</span>
            </button>
          )}
        </div>
      </header>

      {(pending || rejected) && (
        <div className={`px-4 py-2 text-xs ${pending ? 'bg-[#FFF8E1] text-[#574500]' : 'bg-[#FFDAD6] text-[#93000A]'}`}>
          {pending
            ? `Tasarım ${formatDate(workspace.pendingSubmittedAt)} tarihinde onaya gönderildi. Düzenlemeye devam edebilirsiniz; yeni hâlini göndermek için "Yeniden Gönder"e basın.`
            : `Son gönderim reddedildi (${formatDate(workspace.lastReviewedAt)}). Not: ${workspace.lastReviewNote ?? '-'}`}
        </div>
      )}
      {workspace.lastReviewApproved === true && !pending && !dirty && workspace.lastReviewedAt && (
        <div className="bg-[#B8EFD0]/50 px-4 py-2 text-xs text-[#002114]">
          Son gönderim onaylandı ve yayında (sürüm {workspace.publishedVersion}, {formatDate(workspace.publishedAt)}).
          {workspace.lastReviewNote ? ` Not: ${workspace.lastReviewNote}` : ''}
        </div>
      )}

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        {/* Sol panel */}
        <aside className="flex min-h-0 w-full flex-col border-r border-[#DFE4E0] bg-[#F3F4F5] lg:w-[400px] lg:flex-shrink-0">
          <nav className="flex gap-1 overflow-x-auto border-b border-[#DFE4E0] bg-white px-2 py-2">
            {TABS.map(([key, icon, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setTab(key);
                  setHeaderFocus(null);
                  if (key === 'home') setPreviewPath('/');
                  if (key === 'pages' && page) setPreviewPath(`/sayfa/${page.slug}`);
                }}
                className={`flex flex-shrink-0 flex-col items-center gap-0.5 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition ${tab === key ? 'bg-[#06402B] text-white' : 'text-[#404943] hover:bg-[#F3F4F5]'}`}
              >
                <span className="material-symbols-outlined text-[20px]">{icon}</span>
                {label}
              </button>
            ))}
          </nav>

          <div className="min-h-0 flex-1 space-y-6 overflow-y-auto p-4">
            {tab === 'theme' && (
              <>
                <Section title="Hazır renk paletleri">
                  <div className="grid grid-cols-2 gap-2">
                    {THEME_PRESETS.map((preset) => (
                      <button
                        key={preset.name}
                        type="button"
                        onClick={() => setPath('theme', { ...doc.theme, ...preset.values })}
                        className="flex items-center gap-2 rounded-lg border border-[#DFE4E0] bg-white p-2 text-left text-xs font-medium hover:border-[#06402B]"
                      >
                        <span className="flex">
                          {['brand', 'accent', 'background'].map((key) => (
                            <span key={key} className="-ml-1 h-5 w-5 rounded-full border-2 border-white first:ml-0" style={{ background: preset.values[key] }} />
                          ))}
                        </span>
                        {preset.name}
                      </button>
                    ))}
                  </div>
                </Section>
                <Section
                  title="Tema ayarları"
                  actions={
                    <SmallButton icon="undo" onClick={() => setPath('theme', structuredClone(DEFAULT_DESIGN.theme))}>
                      Varsayılan
                    </SmallButton>
                  }
                >
                  <FieldList schema={THEME_SCHEMA} value={doc.theme} onChange={(next) => setPath('theme', next)} />
                </Section>
              </>
            )}

            {tab === 'header' && (
              <>
                <Section title="Site kimliği">
                  <FieldList schema={SITE_SCHEMA} value={doc.site} pages={linkOptions} onChange={(next) => setPath('site', next)} />
                </Section>
                <Section
                  title="Üst menü"
                  actions={
                    <SmallButton icon="undo" onClick={() => setPath('header', structuredClone(DEFAULT_DESIGN.header))}>
                      Varsayılan
                    </SmallButton>
                  }
                >
                  <FieldList schema={HEADER_SCHEMA} value={doc.header} pages={linkOptions} onChange={(next) => setPath('header', next)} />
                  <p className="text-[11px] text-[#59635D]">Sayfalar sekmesinde "Üst menüde göster" açık olan sayfalar menünün sonuna otomatik eklenir.</p>
                </Section>
              </>
            )}

            {tab === 'footer' && (
              <Section
                title="Alt bilgi"
                actions={
                  <SmallButton icon="undo" onClick={() => setPath('footer', structuredClone(DEFAULT_DESIGN.footer))}>
                    Varsayılan
                  </SmallButton>
                }
              >
                <FieldList schema={FOOTER_SCHEMA} value={doc.footer} pages={linkOptions} onChange={(next) => setPath('footer', next)} />
              </Section>
            )}

            {tab === 'footer' && (
              <Section title="Alt bilginin üstündeki bloklar (tüm sayfalarda)" id="designer-footer-blocks">
                <BlockEditor
                  blocks={doc.footer.topBlocks ?? []}
                  pages={linkOptions}
                  openIndex={footerBlockOpen}
                  onOpenChange={setFooterBlockOpen}
                  onChange={(next) => setPath('footer', { ...doc.footer, topBlocks: next })}
                />
                <p className="text-[11px] text-[#59635D]">Örn. kampanya şeridi veya duyuru: ana sayfa, hazır sayfalar ve özel sayfaların hepsinde alt bilginin hemen üstünde görünür.</p>
              </Section>
            )}

            {tab === 'builtin' && builtinMeta && (
              <>
                <Section title="Sayfa">
                  <div className="grid grid-cols-3 gap-1.5">
                    {BUILTIN_PAGES.map((p) => (
                      <button
                        key={p.key}
                        type="button"
                        onClick={() => {
                          setBuiltinKey(p.key);
                          setBuiltinSection('hero');
                          setBuiltinBlockOpen(-1);
                          setPreviewPath(p.path);
                        }}
                        className={`rounded-lg border px-2 py-2 text-sm font-semibold ${builtinKey === p.key ? 'border-[#06402B] bg-[#06402B] text-white' : 'border-[#DFE4E0] bg-white text-[#191C1D] hover:border-[#06402B]'}`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </Section>

                <Section title="Bölümler (sıra ve görünürlük)">
                  <SectionOrderList
                    sections={builtinMeta.sections}
                    order={builtinOrder}
                    hidden={builtinHidden}
                    selected={builtinSection}
                    onSelect={(key) => {
                      setBuiltinSection(key);
                      setBuiltinBlockOpen(-1);
                    }}
                    onOrder={(sectionOrder) => setBuiltin({ ...builtinDoc, sectionOrder })}
                    onToggle={(key) =>
                      setBuiltin({
                        ...builtinDoc,
                        hidden: builtinHidden.has(key) ? [...builtinHidden].filter((k) => k !== key) : [...builtinHidden, key],
                      })
                    }
                  />
                </Section>

                <Section
                  id="designer-builtin-editor"
                  title={builtinMeta.sections.find((section) => section.key === builtinSection)?.label ?? ''}
                  actions={
                    <SmallButton
                      icon="undo"
                      onClick={() => setBuiltin({ ...builtinDoc, [builtinSection]: structuredClone(DEFAULT_DESIGN[builtinKey][builtinSection]) })}
                    >
                      Varsayılan
                    </SmallButton>
                  }
                >
                  <FieldList
                    schema={BUILTIN_SCHEMAS[builtinKey]?.[builtinSection] ?? []}
                    value={builtinDoc[builtinSection] ?? {}}
                    pages={linkOptions}
                    onChange={(next) => setBuiltin({ ...builtinDoc, [builtinSection]: next })}
                  />
                </Section>

                <Section title="Sayfa sonuna ek bloklar" id="designer-builtin-blocks">
                  <BlockEditor
                    blocks={builtinDoc.extraBlocks ?? []}
                    pages={linkOptions}
                    openIndex={builtinBlockOpen}
                    onOpenChange={setBuiltinBlockOpen}
                    onChange={(next) => setBuiltin({ ...builtinDoc, extraBlocks: next })}
                  />
                </Section>
              </>
            )}

            {tab === 'auth' && (
              <>
                <Section title="Ekran">
                  <div className="grid grid-cols-2 gap-1.5">
                    {AUTH_SCREENS.map(([key, label, path]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => {
                          setAuthScreen(key);
                          setPreviewPath(path);
                        }}
                        className={`rounded-lg border px-2 py-2 text-sm font-semibold ${authScreen === key ? 'border-[#06402B] bg-[#06402B] text-white' : 'border-[#DFE4E0] bg-white text-[#191C1D] hover:border-[#06402B]'}`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <p className="text-[11px] text-[#59635D]">Form alanları, doğrulama ve güvenlik adımları sabittir; tanıtım alanı, başlıklar ve yazılar değişir. Logo ve site adı "Site ve Menü" sekmesinden gelir.</p>
                </Section>

                <Section
                  title={AUTH_SCREENS.find(([key]) => key === authScreen)?.[1] ?? ''}
                  actions={
                    <SmallButton icon="undo" onClick={() => setPath('auth', { ...doc.auth, [authScreen]: structuredClone(DEFAULT_DESIGN.auth[authScreen]) })}>
                      Varsayılan
                    </SmallButton>
                  }
                >
                  <FieldList
                    schema={AUTH_SCHEMAS[authScreen]}
                    value={doc.auth?.[authScreen] ?? {}}
                    pages={linkOptions}
                    onChange={(next) => setPath('auth', { ...doc.auth, [authScreen]: next })}
                  />
                </Section>
              </>
            )}

            {tab === 'home' && (
              <>
                <Section title="Bölümler (sıra ve görünürlük)">
                  <SectionOrderList
                    order={order}
                    hidden={hidden}
                    selected={homeSection}
                    onSelect={setHomeSection}
                    onOrder={(sectionOrder) => setHome({ ...home, sectionOrder })}
                    onToggle={(key) => setHome({ ...home, hidden: hidden.has(key) ? [...hidden].filter((k) => k !== key) : [...hidden, key] })}
                  />
                  <p className="text-[11px] text-[#59635D]">Tutamaktan tutup sürükleyerek sırayı değiştirin. Önizlemede "Seç" modunda bölümleri doğrudan sayfa üzerinde de sürükleyebilirsiniz.</p>
                </Section>

                <Section
                  id="designer-section-editor"
                  title={HOME_SECTIONS.find((s) => s.key === homeSection)?.label ?? ''}
                  actions={
                    <SmallButton icon="undo" onClick={() => setHome({ ...home, [homeSection]: structuredClone(DEFAULT_DESIGN.home[homeSection]) })}>
                      Varsayılan
                    </SmallButton>
                  }
                >
                  <FieldList
                    schema={HOME_SCHEMAS[homeSection] ?? []}
                    value={home[homeSection]}
                    pages={linkOptions}
                    onChange={(next) => setHome({ ...home, [homeSection]: next })}
                  />
                </Section>

                <Section title="Sayfa sonuna ek bloklar" id="designer-home-blocks">
                  <BlockEditor
                    blocks={home.extraBlocks}
                    pages={linkOptions}
                    openIndex={homeBlockOpen}
                    onOpenChange={setHomeBlockOpen}
                    onChange={(next) => setHome({ ...home, extraBlocks: next })}
                  />
                </Section>
              </>
            )}

            {tab === 'pages' && (
              <>
                <Section
                  title={`Sayfalar (${pages.length})`}
                >
                  <form
                    className="flex gap-2"
                    onSubmit={(event) => {
                      event.preventDefault();
                      addPage();
                    }}
                  >
                    <input
                      value={newPageTitle}
                      onChange={(event) => setNewPageTitle(event.target.value)}
                      maxLength={120}
                      placeholder="Yeni sayfa başlığı (ör. Yaz Kampanyası)"
                      className="min-w-0 flex-1 rounded-lg border border-[#DFE4E0] bg-white px-3 py-2 text-sm outline-none focus:border-[#06402B]"
                    />
                    <button type="submit" disabled={!newPageTitle.trim()} className="inline-flex items-center gap-1 rounded-lg bg-[#06402B] px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">
                      <span className="material-symbols-outlined text-base">note_add</span>
                      Oluştur
                    </button>
                  </form>
                  {pages.length === 0 && (
                    <p className="rounded-lg bg-white px-3 py-4 text-center text-xs text-[#59635D]">
                      Kampanya, tanıtım veya bilgi sayfası oluşturun. Sayfalar /sayfa/adres altında yayınlanır.
                    </p>
                  )}
                  <PageList
                    pages={pages}
                    selectedIndex={pageIndex}
                    onChange={(next) => {
                      setPages(next);
                      setPageIndex(-1);
                    }}
                    onSelect={(index) => {
                      setPageIndex(index);
                      setPageBlockOpen(-1);
                      setPreviewPath(`/sayfa/${pages[index].slug}`);
                    }}
                    onDuplicate={(index) => {
                      const item = pages[index];
                      let slug = `${item.slug}-kopya`;
                      let n = 2;
                      while (pages.some((p) => p.slug === slug)) slug = `${item.slug}-kopya-${n++}`;
                      setPages([...pages, { ...structuredClone(item), slug, title: `${item.title} (kopya)` }]);
                    }}
                    onDelete={(index) => {
                      if (!window.confirm(`"${pages[index].title}" sayfası silinsin mi?`)) return;
                      setPages(pages.filter((_, i) => i !== index));
                      setPageIndex(-1);
                      setPreviewPath('/');
                    }}
                  />
                </Section>

                {page && (
                  <>
                    <Section title="Sayfa ayarları">
                      <label className="block space-y-1.5">
                        <span className="text-xs font-semibold text-[#404943]">Adres</span>
                        <div className="flex items-center rounded-lg border border-[#DFE4E0] bg-white text-sm">
                          <span className="pl-3 text-[#59635D]">/sayfa/</span>
                          <input
                            className="w-full rounded-r-lg bg-transparent px-1 py-2 outline-none"
                            value={page.slug}
                            onChange={(event) => {
                              const slug = event.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 60);
                              updatePage(pageIndex, { ...page, slug });
                              setPreviewPath(`/sayfa/${slug}`);
                            }}
                          />
                        </div>
                        {(!SLUG.test(page.slug) || pages.filter((p) => p.slug === page.slug).length > 1) && (
                          <span className="block text-[11px] text-[#BA1A1A]">Adres benzersiz olmalı; küçük harf, rakam ve tire kullanın.</span>
                        )}
                      </label>
                      <FieldList schema={PAGE_SCHEMA} value={page} onChange={(next) => updatePage(pageIndex, next)} />
                    </Section>
                    <Section title="İçerik blokları" id="designer-page-blocks">
                      <BlockEditor
                        blocks={page.blocks}
                        pages={linkOptions}
                        openIndex={pageBlockOpen}
                        onOpenChange={setPageBlockOpen}
                        onChange={(blocks) => updatePage(pageIndex, { ...page, blocks })}
                      />
                    </Section>
                  </>
                )}
              </>
            )}

            {tab === 'media' && (
              <Section title="Medya kütüphanesi">
                <MediaLibrary />
              </Section>
            )}

            {tab === 'versions' && (
              <>
                <Section title="Yayındaki tasarım">
                  <div className="rounded-lg border border-[#DFE4E0] bg-white p-3 text-sm">
                    {workspace.publishedVersion > 0 ? (
                      <>
                        Sürüm <strong>{workspace.publishedVersion}</strong> · {formatDate(workspace.publishedAt)}
                      </>
                    ) : (
                      'Henüz yayınlanmış bir tasarım yok; site varsayılan görünümde.'
                    )}
                    <div className="mt-2 flex flex-wrap gap-2">
                      <SmallButton icon="visibility" onClick={() => setCompare({ label: 'Yayındaki', json: workspace.publishedJson })}>
                        Yayındakini önizle
                      </SmallButton>
                      {pending && (
                        <SmallButton icon="pending" onClick={() => setCompare({ label: 'Onay bekleyen', json: workspace.pendingJson })}>
                          Onay bekleyeni önizle
                        </SmallButton>
                      )}
                    </div>
                  </div>
                </Section>

                <Section title="Sürüm geçmişi">
                  {workspace.versions.length === 0 ? (
                    <p className="text-xs text-[#59635D]">Henüz sürüm yok.</p>
                  ) : (
                    <div className="space-y-1.5">
                      {workspace.versions.map((version) => (
                        <div key={version.version} className="rounded-lg border border-[#DFE4E0] bg-white p-2.5">
                          <div className="flex items-center justify-between text-sm">
                            <strong>Sürüm {version.version}</strong>
                            <span className="text-[11px] text-[#59635D]">{formatDate(version.publishedAt)}</span>
                          </div>
                          {version.note && <p className="mt-1 text-xs text-[#404943]">{version.note}</p>}
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            <SmallButton icon="visibility" onClick={() => previewVersion(version.version)}>
                              Önizle
                            </SmallButton>
                            <SmallButton icon="edit" onClick={() => loadVersionToDraft(version.version)}>
                              Taslağa al
                            </SmallButton>
                            {isAdmin && version.version !== workspace.publishedVersion && (
                              <SmallButton icon="history" tone="danger" onClick={() => restoreVersion(version.version)}>
                                Yayına geri al
                              </SmallButton>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </Section>

                <Section title="Yedekleme">
                  <div className="flex flex-wrap gap-2">
                    <SmallButton icon="download" onClick={exportDesign}>
                      Dışa aktar (JSON)
                    </SmallButton>
                    <SmallButton icon="upload" onClick={() => importRef.current?.click()}>
                      İçe aktar
                    </SmallButton>
                    <input ref={importRef} type="file" accept="application/json,.json" hidden onChange={(event) => importDesign(event.target.files?.[0])} />
                  </div>
                  <SmallButton
                    icon="refresh"
                    tone="danger"
                    onClick={() => {
                      if (window.confirm('Taslak tamamen varsayılan tasarıma döndürülsün mü? (Geri al ile geri getirilebilir.)')) update(structuredClone(DEFAULT_DESIGN));
                    }}
                  >
                    Taslağı varsayılana sıfırla
                  </SmallButton>
                </Section>
              </>
            )}
          </div>
        </aside>

        {/* Önizleme */}
        <main className="flex min-h-[60vh] min-w-0 flex-1 flex-col">
          <div className="flex flex-wrap items-center gap-2 border-b border-[#DFE4E0] bg-white px-3 py-2">
            <select
              value={previewPath}
              onChange={(event) => setPreviewPath(event.target.value)}
              className="rounded-lg border border-[#DFE4E0] bg-white px-2 py-1.5 text-sm"
              aria-label="Önizlenecek sayfa"
            >
              {PREVIEW_PAGES.map(([path, label]) => (
                <option key={path} value={path}>
                  {label}
                </option>
              ))}
              {pages.map((item) => (
                <option key={item.slug} value={`/sayfa/${item.slug}`}>
                  Sayfa: {item.title}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setSelectMode((current) => !current)}
              title={selectMode ? 'Seç modu açık: tıklayınca düzenleyici açılır, tutup sürükleyince taşınır' : 'Gezinme modu: bağlantılar çalışır'}
              className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold ${selectMode ? 'bg-[#2563EB] text-white' : 'border border-[#DFE4E0] text-[#404943] hover:bg-[#F3F4F5]'}`}
            >
              <span className="material-symbols-outlined text-[18px]">{selectMode ? 'ads_click' : 'pan_tool'}</span>
              {selectMode ? 'Seç ve sürükle' : 'Gezin'}
            </button>
            <div className="flex rounded-lg border border-[#DFE4E0] p-0.5">
              {Object.entries(DEVICES).map(([key, meta]) => (
                <button
                  key={key}
                  type="button"
                  title={meta.label}
                  onClick={() => setDevice(key)}
                  className={`flex h-8 w-9 items-center justify-center rounded-md ${device === key ? 'bg-[#06402B] text-white' : 'text-[#404943] hover:bg-[#F3F4F5]'}`}
                >
                  <span className="material-symbols-outlined text-[20px]">{meta.icon}</span>
                </button>
              ))}
            </div>
            {compare ? (
              <div className="flex items-center gap-2 rounded-lg bg-[#FFF8E1] px-3 py-1.5 text-xs text-[#574500]">
                Gösterilen: <strong>{compare.label}</strong>
                <button type="button" onClick={() => setCompare(null)} className="font-semibold underline">
                  Taslağa dön
                </button>
              </div>
            ) : (
              <span className="text-xs text-[#59635D]">Taslak önizlemesi · ziyaretçiler görmez</span>
            )}
            <a
              href={previewPath}
              target="_blank"
              rel="noopener noreferrer"
              className="ml-auto inline-flex items-center gap-1 text-xs font-semibold text-[#06402B]"
              title="Yayındaki hâlini yeni sekmede aç"
            >
              <span className="material-symbols-outlined text-base">open_in_new</span>
              Canlı site
            </a>
          </div>
          <div className="min-h-0 flex-1">
            <PreviewFrame
              json={previewJson}
              path={previewPath}
              device={device}
              selectMode={selectMode && !compare}
              selectedId={selectedId}
              onSelect={handleSelect}
              onMove={handleMove}
            />
          </div>
        </main>
      </div>

      {submitOpen && (
        <div className="fixed inset-0 z-[2000] flex items-center justify-center bg-black/50 p-4" onClick={() => setSubmitOpen(false)}>
          <div className="w-full max-w-md space-y-4 rounded-2xl bg-white p-5 shadow-2xl" onClick={(event) => event.stopPropagation()} role="dialog" aria-modal="true">
            <h3 className="text-lg font-semibold">Onaya gönder</h3>
            <p className="text-sm text-[#404943]">
              Taslak kaydedilip platform yöneticisine gönderilecek. Onaylanınca sitede herkes görür; reddedilirse notu burada görürsünüz.
            </p>
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[#404943]">Değişiklik notu (isteğe bağlı)</span>
              <textarea
                rows={3}
                maxLength={500}
                value={submitNote}
                onChange={(event) => setSubmitNote(event.target.value)}
                placeholder="Ör. Yeni kampanya sayfası ve ana sayfa renkleri"
                className="w-full rounded-lg border border-[#DFE4E0] px-3 py-2 text-sm outline-none focus:border-[#06402B]"
              />
            </label>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setSubmitOpen(false)} className="rounded-lg px-4 py-2 text-sm font-semibold text-[#404943] hover:bg-[#F3F4F5]">
                Vazgeç
              </button>
              <button type="button" onClick={submit} disabled={busy !== ''} className="rounded-lg bg-[#06402B] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
                {busy === 'submit' ? 'Gönderiliyor...' : 'Gönder'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
