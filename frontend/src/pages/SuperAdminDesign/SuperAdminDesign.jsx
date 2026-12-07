import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import { siteDesignApi } from '../../api/siteDesign.js';
import { useToast } from '../../context/ToastContext.jsx';
import PreviewFrame from '../Designer/PreviewFrame.jsx';
import { DEVICES, PREVIEW_PAGES } from '../Designer/schemas.js';
import { resolveDesign } from '../../siteDesign/theme.js';

function formatDate(value) {
  if (!value) return '-';
  return new Date(value).toLocaleString('tr-TR', { dateStyle: 'medium', timeStyle: 'short' });
}

function errorText(error, fallback) {
  const errors = error?.body?.errors;
  if (Array.isArray(errors) && errors.length) return errors.join(' ');
  return error?.body?.detail || error?.body?.title || error?.message || fallback;
}

/** Yayındaki ve onay bekleyen tasarım arasındaki farkın kısa özeti (hangi bölümler değişti). */
function changedAreas(publishedJson, pendingJson) {
  const a = resolveDesign(publishedJson);
  const b = resolveDesign(pendingJson);
  const labels = {
    theme: 'Tema',
    site: 'Site kimliği',
    header: 'Üst menü',
    footer: 'Alt bilgi',
    services: 'Hizmetler sayfası',
    about: 'Hakkımızda sayfası',
    contact: 'İletişim sayfası',
    auth: 'Giriş ve kayıt ekranları',
    pages: 'Özel sayfalar',
  };
  const changes = Object.entries(labels)
    .filter(([key]) => JSON.stringify(a[key]) !== JSON.stringify(b[key]))
    .map(([, label]) => label);
  const homeKeys = Object.keys(b.home ?? {}).filter((key) => JSON.stringify(a.home?.[key]) !== JSON.stringify(b.home?.[key]));
  if (homeKeys.length) changes.push(`Ana sayfa (${homeKeys.length} alan)`);
  return changes;
}

/**
 * SuperAdmin > Site Tasarımı: Tasarımcının gönderdiği tasarımı önizler, onaylar (yayına alır)
 * veya not ile reddeder. Eski sürümlere geri dönüş de buradan yapılır.
 */
export default function SuperAdminDesign() {
  const toast = useToast();
  const [workspace, setWorkspace] = useState(null);
  const [view, setView] = useState('pending');
  const [versionJson, setVersionJson] = useState(null);
  const [device, setDevice] = useState('desktop');
  const [path, setPath] = useState('/');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await siteDesignApi.getWorkspace();
      setWorkspace(data);
      setView((current) => (current === 'pending' && !data.pendingJson ? 'published' : current));
    } catch (error) {
      toast.error(errorText(error, 'Tasarım bilgisi alınamadı.'));
    }
  }, [toast]);

  useEffect(() => {
    const first = setTimeout(load, 0);
    return () => clearTimeout(first);
  }, [load]);

  const review = async (approve) => {
    if (!approve && !note.trim()) {
      toast.error('Reddederken tasarımcıya bir not yazın.');
      return;
    }
    if (approve && !window.confirm('Tasarım yayına alınsın mı? Site herkes için hemen değişir.')) return;
    setBusy(true);
    try {
      await siteDesignApi.review(approve, note.trim());
      toast.success(approve ? 'Tasarım yayına alındı.' : 'Tasarım reddedildi; tasarımcı notu görecek.');
      setNote('');
      setView('published');
      await load();
    } catch (error) {
      toast.error(errorText(error, 'İşlem yapılamadı.'));
    } finally {
      setBusy(false);
    }
  };

  const showVersion = async (version) => {
    try {
      const data = await siteDesignApi.getVersion(version);
      setVersionJson({ version, json: data.json });
      setView('version');
    } catch (error) {
      toast.error(errorText(error, 'Sürüm alınamadı.'));
    }
  };

  const restore = async (version) => {
    if (!window.confirm(`Sürüm ${version} yeniden yayına alınsın mı? Site hemen değişir.`)) return;
    try {
      await siteDesignApi.restore(version);
      toast.success(`Sürüm ${version} yeniden yayında.`);
      setView('published');
      await load();
    } catch (error) {
      toast.error(errorText(error, 'Geri yüklenemedi.'));
    }
  };

  if (!workspace) {
    return <div className="p-6 text-on-surface-variant">Yükleniyor...</div>;
  }

  const pending = Boolean(workspace.pendingJson);
  const json =
    view === 'pending' && pending
      ? workspace.pendingJson
      : view === 'draft'
        ? workspace.draftJson
        : view === 'version' && versionJson
          ? versionJson.json
          : workspace.publishedJson;
  const changes = pending ? changedAreas(workspace.publishedJson, workspace.pendingJson) : [];
  const customPages = resolveDesign(json).pages ?? [];

  const viewButton = (key, label, disabled = false) => (
    <button
      type="button"
      disabled={disabled}
      onClick={() => setView(key)}
      className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition disabled:opacity-40 ${view === key ? 'bg-primary-container text-white' : 'bg-white text-on-surface hover:bg-surface-container'}`}
    >
      {label}
    </button>
  );

  return (
    <div className="space-y-5 p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-headline-md text-headline-md text-on-surface">Site Tasarımı</h1>
          <p className="text-sm text-on-surface-variant">
            Tasarımcının gönderdiği değişiklikleri önizleyin; onaylayınca sitede yayına girer.
          </p>
        </div>
        <Link to="/designer" className="inline-flex items-center gap-1.5 rounded-lg bg-primary-container px-4 py-2 text-sm font-semibold text-white">
          <span className="material-symbols-outlined text-base">edit</span>
          Tasarım Stüdyosunu Aç
        </Link>
      </div>

      <div className="grid gap-5 xl:grid-cols-[360px_1fr]">
        <div className="space-y-4">
          <div className={`rounded-2xl border p-4 ${pending ? 'border-[#E9C349] bg-[#FFF8E1]' : 'border-outline-variant bg-white'}`}>
            <h2 className="mb-2 text-sm font-bold text-on-surface">{pending ? 'Onay bekleyen tasarım' : 'Onay bekleyen tasarım yok'}</h2>
            {pending ? (
              <div className="space-y-3 text-sm">
                <p className="text-on-surface-variant">Gönderim: {formatDate(workspace.pendingSubmittedAt)}</p>
                {workspace.pendingNote && (
                  <p className="rounded-lg bg-white px-3 py-2 text-on-surface">
                    <span className="block text-[11px] font-semibold text-on-surface-variant">Tasarımcının notu</span>
                    {workspace.pendingNote}
                  </p>
                )}
                {changes.length > 0 && (
                  <div>
                    <span className="text-[11px] font-semibold text-on-surface-variant">Değişen alanlar</span>
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      {changes.map((change) => (
                        <span key={change} className="rounded-full bg-white px-2.5 py-0.5 text-xs text-on-surface">
                          {change}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                <textarea
                  rows={3}
                  maxLength={500}
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                  placeholder="Tasarımcıya not (reddederken zorunlu)"
                  className="w-full rounded-lg border border-outline-variant bg-white px-3 py-2 text-sm outline-none focus:border-primary-container"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => review(true)}
                    className="flex-1 rounded-lg bg-primary-container px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                  >
                    Onayla ve yayınla
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => review(false)}
                    className="flex-1 rounded-lg border border-[#BA1A1A] px-4 py-2 text-sm font-semibold text-[#BA1A1A] disabled:opacity-50"
                  >
                    Reddet
                  </button>
                </div>
              </div>
            ) : (
              <p className="text-sm text-on-surface-variant">
                {workspace.lastReviewedAt
                  ? `Son inceleme: ${formatDate(workspace.lastReviewedAt)} (${workspace.lastReviewApproved ? 'onaylandı' : 'reddedildi'}).`
                  : 'Tasarımcı bir tasarım gönderdiğinde burada görünür.'}
              </p>
            )}
          </div>

          <div className="rounded-2xl border border-outline-variant bg-white p-4">
            <h2 className="mb-1 text-sm font-bold text-on-surface">Yayındaki sürüm</h2>
            <p className="mb-3 text-sm text-on-surface-variant">
              {workspace.publishedVersion > 0
                ? `Sürüm ${workspace.publishedVersion} · ${formatDate(workspace.publishedAt)}`
                : 'Varsayılan tasarım (henüz yayın yok)'}
            </p>
            <h3 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">Sürüm geçmişi</h3>
            <div className="max-h-80 space-y-1.5 overflow-y-auto">
              {workspace.versions.length === 0 && <p className="text-xs text-on-surface-variant">Henüz sürüm yok.</p>}
              {workspace.versions.map((version) => (
                <div key={version.version} className="flex items-center gap-2 rounded-lg border border-outline-variant px-2.5 py-2">
                  <div className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-on-surface">
                      Sürüm {version.version}
                      {version.version === workspace.publishedVersion && <span className="ml-1.5 text-[11px] font-normal text-primary-container">yayında</span>}
                    </span>
                    <span className="block truncate text-[11px] text-on-surface-variant">
                      {formatDate(version.publishedAt)}
                      {version.note ? ` · ${version.note}` : ''}
                    </span>
                  </div>
                  <button type="button" onClick={() => showVersion(version.version)} title="Önizle" className="flex h-8 w-8 items-center justify-center rounded-md hover:bg-surface-container">
                    <span className="material-symbols-outlined text-[18px]">visibility</span>
                  </button>
                  {version.version !== workspace.publishedVersion && (
                    <button type="button" onClick={() => restore(version.version)} title="Yayına geri al" className="flex h-8 w-8 items-center justify-center rounded-md text-[#BA1A1A] hover:bg-[#FFDAD6]/50">
                      <span className="material-symbols-outlined text-[18px]">history</span>
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="flex h-[78vh] flex-col overflow-hidden rounded-2xl border border-outline-variant bg-surface-container">
          <div className="flex flex-wrap items-center gap-2 border-b border-outline-variant bg-surface-container-lowest px-3 py-2">
            {viewButton('pending', 'Onay bekleyen', !pending)}
            {viewButton('published', 'Yayındaki')}
            {viewButton('draft', 'Taslak')}
            {view === 'version' && versionJson && viewButton('version', `Sürüm ${versionJson.version}`)}
            <select value={path} onChange={(event) => setPath(event.target.value)} className="rounded-lg border border-outline-variant bg-white px-2 py-1.5 text-xs">
              {PREVIEW_PAGES.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
              {customPages.map((page) => (
                <option key={page.slug} value={`/sayfa/${page.slug}`}>
                  Sayfa: {page.title}
                </option>
              ))}
            </select>
            <div className="ml-auto flex rounded-lg border border-outline-variant p-0.5">
              {Object.entries(DEVICES).map(([key, meta]) => (
                <button
                  key={key}
                  type="button"
                  title={meta.label}
                  onClick={() => setDevice(key)}
                  className={`flex h-7 w-8 items-center justify-center rounded-md ${device === key ? 'bg-primary-container text-white' : 'text-on-surface-variant'}`}
                >
                  <span className="material-symbols-outlined text-[18px]">{meta.icon}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="min-h-0 flex-1">
            <PreviewFrame json={json} path={path} device={device} />
          </div>
        </div>
      </div>
    </div>
  );
}
