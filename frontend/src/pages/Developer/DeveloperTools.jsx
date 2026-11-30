import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Editor from '@monaco-editor/react';
import { ApiError } from '../../api/client.js';
import { connectDeveloperLogs, developerSql, fetchDeveloperLogs } from '../../api/developer.js';
import {
  DEFAULT_BRANCH, DEFAULT_REPO, getGitHubToken, getRepo, github, GitHubError, runStatusText, setGitHubToken, setRepo,
} from '../../api/github.js';

/**
 * Developer paneli araç sekmeleri: Canlı Loglar, SQL Konsolu (salt okunur), Kod & GitHub, Yayın.
 *
 * Yayın sırasında panel kapanmasın diye: bu sekmeler ana pakette gelir (sonradan dosya istemez), kod
 * editörü (Monaco) CDN'den yüklenir, GitHub ve yayın ilerlemesi doğrudan api.github.com'dan okunur.
 * Sunucularımız yeniden başlarken loglar kendiliğinden yeniden bağlanır.
 */

const card = 'bg-surface-container-lowest border border-outline-variant rounded-xl ambient-shadow';
const button = 'inline-flex items-center gap-1 px-3 py-1.5 rounded-md text-[13px] font-medium disabled:opacity-40';
const primary = `${button} bg-[#0f172a] text-white hover:bg-slate-700`;
const secondary = `${button} border border-outline-variant hover:bg-surface-container-high`;

function errorText(error) {
  if (error instanceof ApiError || error instanceof GitHubError) return error.message;
  return error?.message ?? 'İşlem tamamlanamadı.';
}

// --------------------------------------------------------------------------- Canlı loglar

const LEVEL_TONE = {
  Critical: 'text-red-300 bg-red-950/60',
  Error: 'text-red-300',
  Warning: 'text-amber-300',
  Information: 'text-sky-300',
};

export function LogsTab() {
  const [entries, setEntries] = useState([]);
  const [state, setState] = useState('connecting');
  const [level, setLevel] = useState('all');
  const [filter, setFilter] = useState('');
  const [paused, setPaused] = useState(false);
  const [expanded, setExpanded] = useState(null);
  const pausedRef = useRef(false);
  const seen = useRef(new Set());

  const add = useCallback((list) => {
    setEntries((current) => {
      const next = [...current];
      for (const entry of list) {
        const key = `${entry.instance}:${entry.id}`;
        if (seen.current.has(key)) continue;
        seen.current.add(key);
        next.push(entry);
      }
      next.sort((a, b) => new Date(a.timeUtc) - new Date(b.timeUtc));
      return next.slice(-1000);
    });
  }, []);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    let stop = () => {};
    let cancelled = false;
    fetchDeveloperLogs().then((list) => !cancelled && add(list)).catch(() => {});
    connectDeveloperLogs({
      onLog: (entry) => {
        if (!pausedRef.current) add([entry]);
      },
      onState: (next) => {
        if (cancelled) return;
        setState(next);
        // Yeniden bağlanınca (ör. yayın sonrası) aradaki satırları geçmişten tamamla.
        if (next === 'connected') fetchDeveloperLogs().then(add).catch(() => {});
      },
    }).then((dispose) => {
      if (cancelled) dispose();
      else stop = dispose;
    });
    return () => {
      cancelled = true;
      stop();
    };
  }, [add]);

  const visible = useMemo(() => {
    const query = filter.trim().toLocaleLowerCase('tr-TR');
    return entries.filter((entry) =>
      (level === 'all' || (level === 'errors' ? ['Error', 'Critical'].includes(entry.level) : entry.level === level))
      && (!query || `${entry.message} ${entry.category} ${entry.exception ?? ''}`.toLocaleLowerCase('tr-TR').includes(query)));
  }, [entries, level, filter]);

  const stateText = { connecting: 'Bağlanıyor…', connected: 'Canlı', reconnecting: 'Yeniden bağlanıyor (sunucu yeniden başlıyor olabilir)…', disconnected: 'Bağlantı yok' }[state];

  return (
    <section className={`${card} flex flex-col`}>
      <div className="px-md py-3 border-b border-outline-variant flex flex-wrap items-center gap-2">
        <span className={`inline-flex items-center gap-1 text-[12px] font-semibold ${state === 'connected' ? 'text-emerald-700' : 'text-amber-700'}`}>
          <span className={`w-2 h-2 rounded-full ${state === 'connected' ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'}`} />
          {stateText}
        </span>
        <select value={level} onChange={(event) => setLevel(event.target.value)} className="border border-outline-variant rounded-md px-2 py-1 text-[13px]">
          <option value="all">Tümü</option>
          <option value="errors">Yalnızca hatalar</option>
          <option value="Warning">Uyarılar</option>
          <option value="Information">Bilgi</option>
        </select>
        <input value={filter} onChange={(event) => setFilter(event.target.value)} placeholder="Ara (mesaj, kategori)" className="border border-outline-variant rounded-md px-2 py-1 text-[13px] flex-1 min-w-[160px]" />
        <button type="button" className={secondary} onClick={() => setPaused((value) => !value)}>
          <span className="material-symbols-outlined text-[18px]">{paused ? 'play_arrow' : 'pause'}</span>
          {paused ? 'Devam' : 'Duraklat'}
        </button>
        <button type="button" className={secondary} onClick={() => { setEntries([]); seen.current.clear(); }}>
          <span className="material-symbols-outlined text-[18px]">delete</span>
          Temizle
        </button>
      </div>
      <div className="bg-[#0b1220] text-slate-200 font-mono text-[12px] h-[60vh] overflow-y-auto p-2">
        {visible.length === 0 ? (
          <p className="text-slate-400 p-2">Kayıt yok. Uyarı ve hatalar oluştukça burada anında görünür.</p>
        ) : visible.map((entry) => {
          const key = `${entry.instance}:${entry.id}`;
          return (
            <div key={key} className={`px-2 py-1 rounded hover:bg-white/5 ${LEVEL_TONE[entry.level] ?? ''}`}>
              <button type="button" className="text-left w-full" onClick={() => setExpanded(expanded === key ? null : key)}>
                <span className="text-slate-500">{new Date(entry.timeUtc).toLocaleTimeString('tr-TR')}</span>{' '}
                <span className="font-semibold">{entry.level.slice(0, 4).toUpperCase()}</span>{' '}
                <span className="text-slate-500">[{entry.instance}]</span>{' '}
                <span className="text-slate-400">{entry.category.split('.').slice(-1)[0]}</span>{' '}
                <span className="text-slate-100 break-words">{entry.message}</span>
              </button>
              {expanded === key && (
                <pre className="mt-1 whitespace-pre-wrap text-slate-300 text-[11px] bg-black/30 rounded p-2">{entry.category}{'\n'}{entry.exception ?? '(istisna ayrıntısı yok)'}</pre>
              )}
            </div>
          );
        })}
      </div>
      <p className="px-md py-2 text-[11px] text-on-surface-variant">Gizli değerler (parola, jeton, anahtar) satırlara yazılmadan maskelenir. Kayıtlar diske yazılmaz; sunucu yeniden başlayınca geçmiş sıfırlanır.</p>
    </section>
  );
}

// --------------------------------------------------------------------------- SQL konsolu (salt okunur)

export function SqlTab() {
  const [tables, setTables] = useState([]);
  const [sql, setSql] = useState('SELECT TOP 50 Id, Email, Role, IsActive, CreatedAt\nFROM Users\nORDER BY CreatedAt DESC');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const loadTables = useCallback(() => developerSql.tables().then(setTables).catch((err) => setError(errorText(err))), []);

  useEffect(() => {
    loadTables();
  }, [loadTables]);

  const run = async (query = sql) => {
    setBusy(true);
    setError('');
    try {
      setResult(await developerSql.query(query));
    } catch (err) {
      setResult(null);
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const quickLook = (table) => {
    const query = table.hasCreatedAt
      ? `SELECT TOP 20 * FROM [${table.name}] ORDER BY CreatedAt DESC`
      : `SELECT TOP 20 * FROM [${table.name}]`;
    setSql(query);
    run(query);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-lg">
      <aside className={`${card} p-3 flex flex-col gap-2 max-h-[75vh] overflow-y-auto`}>
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-[14px]">Tablolar</h3>
          <button type="button" className={secondary} onClick={loadTables} title="Yenile">
            <span className="material-symbols-outlined text-[18px]">refresh</span>
          </button>
        </div>
        {tables.map((table) => (
          <button key={table.name} type="button" onClick={() => quickLook(table)} className="flex justify-between gap-2 text-left text-[13px] px-2 py-1 rounded hover:bg-surface-container-high">
            <span className="truncate">{table.name}</span>
            <span className="text-on-surface-variant tabular-nums">{table.rowCount}</span>
          </button>
        ))}
        <p className="text-[11px] text-on-surface-variant">Tabloya tıklayınca son 20 kayıt gösterilir.</p>
      </aside>

      <section className={`${card} flex flex-col overflow-hidden`}>
        <div className="border-b border-outline-variant">
          <Editor
            height="180px"
            language="sql"
            value={sql}
            onChange={(value) => setSql(value ?? '')}
            options={{ minimap: { enabled: false }, fontSize: 13, scrollBeyondLastLine: false, wordWrap: 'on' }}
            onMount={(editor, monaco) => editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => run(editor.getValue()))}
          />
        </div>
        <div className="px-md py-2 flex flex-wrap items-center gap-2 border-b border-outline-variant">
          <button type="button" className={primary} onClick={() => run()} disabled={busy || !sql.trim()}>
            <span className="material-symbols-outlined text-[18px]">play_arrow</span>
            {busy ? 'Çalışıyor…' : 'Çalıştır (Ctrl+Enter)'}
          </button>
          <span className="text-[12px] text-on-surface-variant">
            Salt okunur: yalnızca SELECT. Her sorgu geri alınan bir işlemde çalışır ve denetim kaydına yazılır. En fazla 500 satır.
          </span>
        </div>
        {error && <p className="px-md py-2 text-[13px] text-red-700 bg-red-50">{error}</p>}
        {result && (
          <div className="flex flex-col">
            <p className="px-md py-2 text-[12px] text-on-surface-variant">
              {result.rows.length} satır · {result.elapsedMs} ms{result.truncated ? ' · ilk 500 satır gösteriliyor' : ''}
              {result.maskedColumns.length > 0 && ` · maskelenen sütunlar: ${result.maskedColumns.join(', ')}`}
            </p>
            <div className="overflow-auto max-h-[50vh]">
              <table className="text-[12px] w-full">
                <thead className="bg-surface-container-low sticky top-0">
                  <tr>{result.columns.map((column) => <th key={column} className="px-3 py-2 text-left font-semibold whitespace-nowrap">{column}</th>)}</tr>
                </thead>
                <tbody>
                  {result.rows.map((row, index) => (
                    <tr key={index} className="border-t border-outline-variant align-top">
                      {row.map((value, column) => (
                        <td key={column} className="px-3 py-1.5 whitespace-nowrap max-w-[320px] truncate" title={value == null ? 'NULL' : String(value)}>
                          {value == null ? <span className="text-on-surface-variant italic">NULL</span> : String(value)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

// --------------------------------------------------------------------------- GitHub bağlantısı

export function GitHubConnect({ onChange, purpose = 'developer' }) {
  const [token, setToken] = useState('');
  const [repo, setRepoValue] = useState(getRepo());
  const [login, setLogin] = useState('');
  const [error, setError] = useState('');
  const hasToken = Boolean(getGitHubToken());

  useEffect(() => {
    if (!getGitHubToken()) return;
    github.me().then((me) => setLogin(me.login)).catch(() => setLogin(''));
  }, []);

  const connect = async (event) => {
    event.preventDefault();
    setError('');
    setGitHubToken(token);
    setRepo(repo || DEFAULT_REPO);
    try {
      const me = await github.me();
      await github.repoInfo();
      setLogin(me.login);
      setToken('');
      onChange?.();
    } catch (err) {
      setGitHubToken('');
      setError(errorText(err));
    }
  };

  const disconnect = () => {
    setGitHubToken('');
    setLogin('');
    onChange?.();
  };

  if (hasToken && login) {
    return (
      <div className="flex flex-wrap items-center gap-2 text-[13px]">
        <span className="material-symbols-outlined text-[18px] text-emerald-700">link</span>
        GitHub: <strong>{login}</strong> · {getRepo()}
        <button type="button" className={secondary} onClick={disconnect}>Bağlantıyı kes</button>
      </div>
    );
  }

  return (
    <form onSubmit={connect} className={`${card} p-md flex flex-col gap-3 max-w-[640px]`}>
      <h3 className="font-semibold">GitHub'a bağlan</h3>
      <p className="text-[13px] text-on-surface-variant leading-relaxed">
        {purpose === 'superadmin'
          ? 'Onay vermek için kendi GitHub hesabınızın kişisel erişim jetonunu (fine-grained) girin: depoda "Pull requests: Read and write", "Contents: Read and write" ve "Actions: Read and write" (ortam onayı için depo yöneticisi olmanız gerekir).'
          : 'Kendi GitHub hesabınızın kişisel erişim jetonunu (fine-grained) girin: depoda "Contents", "Pull requests" ve "Actions" için Read and write. Değişiklikleriniz kendi dalınıza gider; main\'e birleştirme ve yayın SuperAdmin onayıyla olur.'}
      </p>
      <p className="text-[12px] text-on-surface-variant">Jeton yalnızca bu sekmede saklanır ve doğrudan GitHub'a gider; Şükran App sunucusuna gönderilmez. Sekme kapanınca silinir.</p>
      <input value={repo} onChange={(event) => setRepoValue(event.target.value)} placeholder="sahip/depo" className="border border-outline-variant rounded-md px-3 py-2 text-[13px]" />
      <input type="password" autoComplete="off" value={token} onChange={(event) => setToken(event.target.value)} placeholder="github_pat_…" className="border border-outline-variant rounded-md px-3 py-2 text-[13px]" />
      {error && <p className="text-[13px] text-red-700">{error}</p>}
      <button type="submit" className={`${primary} self-start`} disabled={!token.trim()}>Bağlan</button>
    </form>
  );
}

// --------------------------------------------------------------------------- Kod & GitHub

const LANGUAGE_BY_EXTENSION = {
  cs: 'csharp', js: 'javascript', jsx: 'javascript', ts: 'typescript', tsx: 'typescript', json: 'json', css: 'css',
  html: 'html', md: 'markdown', yml: 'yaml', yaml: 'yaml', ps1: 'powershell', sql: 'sql', xml: 'xml', csproj: 'xml', config: 'xml',
};
const languageOf = (path) => LANGUAGE_BY_EXTENSION[path.split('.').pop()?.toLowerCase()] ?? 'plaintext';

export function CodeTab() {
  const [connected, setConnected] = useState(Boolean(getGitHubToken()));
  const [files, setFiles] = useState([]);
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState([]); // [{ path, sha, original, content }]
  const [active, setActive] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [proposal, setProposal] = useState(null); // { title, description } | { pr }

  const loadTree = useCallback(() => {
    github.tree(DEFAULT_BRANCH)
      .then((list) => {
        setFiles(list);
        setError('');
      })
      .catch((err) => setError(errorText(err)));
  }, []);

  useEffect(() => {
    if (!connected) return undefined;
    const timer = setTimeout(loadTree, 0);
    return () => clearTimeout(timer);
  }, [connected, loadTree]);

  const visibleFiles = useMemo(() => {
    const query = search.trim().toLowerCase();
    return files.filter((file) => !query || file.path.toLowerCase().includes(query)).slice(0, 400);
  }, [files, search]);

  const changed = open.filter((file) => file.content !== file.original);
  const current = open.find((file) => file.path === active);

  const openFile = async (file) => {
    if (open.some((item) => item.path === file.path)) {
      setActive(file.path);
      return;
    }
    if (file.size > 1_000_000) {
      setError('Bu dosya editörde açılamayacak kadar büyük (1 MB üstü).');
      return;
    }
    try {
      const content = await github.file(file.sha);
      setOpen((list) => [...list, { path: file.path, sha: file.sha, original: content, content }]);
      setActive(file.path);
    } catch (err) {
      setError(errorText(err));
    }
  };

  const closeFile = (path) => {
    const file = open.find((item) => item.path === path);
    if (file && file.content !== file.original && !window.confirm(`${path} dosyasındaki kaydedilmemiş değişiklikler silinecek. Kapatılsın mı?`)) return;
    setOpen((list) => list.filter((item) => item.path !== path));
    if (active === path) setActive(open.find((item) => item.path !== path)?.path ?? null);
  };

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const pr = await github.proposeChanges({
        files: changed.map(({ path, content }) => ({ path, content })),
        title: proposal.title.trim(),
        description: proposal.description.trim(),
      });
      setOpen((list) => list.map((file) => ({ ...file, original: file.content })));
      setProposal({ pr });
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  if (!connected) return <GitHubConnect onChange={() => setConnected(Boolean(getGitHubToken()))} />;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <GitHubConnect onChange={() => setConnected(Boolean(getGitHubToken()))} />
        <div className="flex items-center gap-2">
          <span className="text-[12px] text-on-surface-variant">{changed.length} değişmiş dosya</span>
          <button type="button" className={primary} disabled={!changed.length} onClick={() => setProposal({ title: '', description: '' })}>
            <span className="material-symbols-outlined text-[18px]">send</span>
            Onaya gönder (Pull Request)
          </button>
        </div>
      </div>

      {error && <p className="text-[13px] text-red-700 bg-red-50 px-3 py-2 rounded">{error}</p>}

      <div className="grid grid-cols-1 lg:grid-cols-[300px_1fr] gap-3">
        <aside className={`${card} p-2 flex flex-col gap-2 h-[70vh]`}>
          <div className="flex gap-1">
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Dosya ara (ör. Program.cs)" className="border border-outline-variant rounded-md px-2 py-1 text-[13px] flex-1" />
            <button type="button" className={secondary} onClick={loadTree} title="Yenile"><span className="material-symbols-outlined text-[18px]">refresh</span></button>
          </div>
          <ul className="overflow-y-auto text-[12px] font-mono flex-1">
            {visibleFiles.map((file) => (
              <li key={file.path}>
                <button type="button" onClick={() => openFile(file)} className={`w-full text-left px-2 py-0.5 rounded truncate hover:bg-surface-container-high ${active === file.path ? 'bg-surface-container-high font-semibold' : ''}`} title={file.path}>
                  {file.path}
                </button>
              </li>
            ))}
          </ul>
          <p className="text-[11px] text-on-surface-variant">Dal: {DEFAULT_BRANCH} · {files.length} dosya</p>
        </aside>

        <section className={`${card} flex flex-col h-[70vh] overflow-hidden`}>
          <div className="flex overflow-x-auto border-b border-outline-variant text-[12px]">
            {open.map((file) => (
              <div key={file.path} className={`flex items-center gap-1 px-3 py-2 border-r border-outline-variant whitespace-nowrap ${active === file.path ? 'bg-surface-container-high' : ''}`}>
                <button type="button" onClick={() => setActive(file.path)}>
                  {file.path.split('/').pop()}{file.content !== file.original ? ' ●' : ''}
                </button>
                <button type="button" onClick={() => closeFile(file.path)} aria-label="Kapat"><span className="material-symbols-outlined text-[16px]">close</span></button>
              </div>
            ))}
          </div>
          {current ? (
            <Editor
              height="100%"
              path={current.path}
              language={languageOf(current.path)}
              value={current.content}
              onChange={(value) => setOpen((list) => list.map((file) => (file.path === current.path ? { ...file, content: value ?? '' } : file)))}
              options={{ fontSize: 13, minimap: { enabled: true }, scrollBeyondLastLine: false, tabSize: 2 }}
            />
          ) : (
            <p className="p-md text-on-surface-variant text-[13px]">Soldan bir dosya seçin. Değişiklikleriniz kendi dalınıza gider ve SuperAdmin onayı olmadan ne main'e girer ne de yayınlanır.</p>
          )}
        </section>
      </div>

      {proposal && (
        <div className="fixed inset-0 z-[1700] bg-black/50 flex items-center justify-center p-4">
          {proposal.pr ? (
            <div className={`${card} bg-white p-md max-w-[520px] w-full flex flex-col gap-3`}>
              <h3 className="font-semibold text-[16px]">Onaya gönderildi</h3>
              <p className="text-[13px]">Değişiklik isteği #{proposal.pr.number} açıldı. SuperAdmin onaylayıp birleştirdikten sonra Yayın sekmesinden yayın başlatılabilir (yayın da SuperAdmin onayı ister).</p>
              <a href={proposal.pr.html_url} target="_blank" rel="noopener noreferrer" className="text-[13px] text-blue-700 underline">GitHub'da aç</a>
              <button type="button" className={`${primary} self-end`} onClick={() => setProposal(null)}>Tamam</button>
            </div>
          ) : (
            <form onSubmit={submit} className={`${card} bg-white p-md max-w-[560px] w-full flex flex-col gap-3`}>
              <h3 className="font-semibold text-[16px]">Değişiklikleri onaya gönder</h3>
              <ul className="text-[12px] font-mono bg-surface-container-low rounded p-2 max-h-[140px] overflow-y-auto">
                {changed.map((file) => <li key={file.path}>{file.path}</li>)}
              </ul>
              <input required value={proposal.title} onChange={(event) => setProposal({ ...proposal, title: event.target.value })} placeholder="Başlık (ör. Menü sayfasında fiyat düzeltmesi)" className="border border-outline-variant rounded-md px-3 py-2 text-[13px]" />
              <textarea value={proposal.description} onChange={(event) => setProposal({ ...proposal, description: event.target.value })} placeholder="Ne değişti, neden?" rows={4} className="border border-outline-variant rounded-md px-3 py-2 text-[13px]" />
              <div className="flex justify-end gap-2">
                <button type="button" className={secondary} onClick={() => setProposal(null)} disabled={busy}>Vazgeç</button>
                <button type="submit" className={primary} disabled={busy || !proposal.title.trim()}>{busy ? 'Gönderiliyor…' : 'Gönder'}</button>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  );
}

// --------------------------------------------------------------------------- Yayın

const STEP_ICON = { completed: 'check_circle', in_progress: 'progress_activity', queued: 'schedule', waiting: 'hourglass_top' };

export function DeployTab({ onDeployed }) {
  const [connected, setConnected] = useState(Boolean(getGitHubToken()));
  const [runs, setRuns] = useState([]);
  const [jobs, setJobs] = useState({});
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const watched = useRef(new Set());

  const load = useCallback(async () => {
    try {
      const data = await github.deployRuns();
      const list = data?.workflow_runs ?? [];
      setRuns(list);
      const active = list.filter((run) => run.status !== 'completed').slice(0, 2);
      const latest = list[0];
      const detail = {};
      for (const run of [...active, latest].filter(Boolean)) {
        detail[run.id] = (await github.runJobs(run.id))?.jobs ?? [];
      }
      setJobs(detail);
      for (const run of list) {
        if (run.status !== 'completed') watched.current.add(run.id);
        else if (watched.current.has(run.id)) {
          watched.current.delete(run.id);
          if (run.conclusion === 'success') onDeployed?.();
        }
      }
      setError('');
    } catch (err) {
      setError(err instanceof GitHubError && err.status === 404
        ? 'Yayın iş akışı (.github/workflows/deploy.yml) depoda bulunamadı. İş akışı ana dala (main) birleştirildikten sonra burada görünür.'
        : errorText(err));
    }
  }, [onDeployed]);

  useEffect(() => {
    if (!connected) return undefined;
    const first = setTimeout(load, 0);
    // GitHub'dan okunur: sunucularımız yeniden başlarken de ilerleme görünür.
    const timer = setInterval(() => document.visibilityState === 'visible' && load(), 6000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [connected, load]);

  const start = async () => {
    if (!window.confirm('main dalından canlıya yayın başlatılsın mı? Yayın, SuperAdmin onaylayana kadar bekler.')) return;
    setBusy(true);
    try {
      await github.dispatchDeploy(note.trim());
      setNote('');
      setTimeout(load, 2500);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  if (!connected) return <GitHubConnect onChange={() => setConnected(Boolean(getGitHubToken()))} />;

  return (
    <div className="flex flex-col gap-lg">
      <GitHubConnect onChange={() => setConnected(Boolean(getGitHubToken()))} />
      <section className={`${card} p-md flex flex-col gap-3`}>
        <h3 className="font-semibold">Canlıya yayın</h3>
        <p className="text-[13px] text-on-surface-variant">
          Yayın main dalından, GitHub'ın makinesinde yapılır ve <strong>SuperAdmin onayı olmadan başlamaz</strong>. Sunucular sırayla
          yeniden başlar (önce yedek, sonra ana); bu sırada panel açık kalır ve ilerleme buradan izlenir.
        </p>
        <div className="flex flex-wrap gap-2">
          <input value={note} onChange={(event) => setNote(event.target.value)} placeholder="Yayın notu (isteğe bağlı)" className="border border-outline-variant rounded-md px-3 py-2 text-[13px] flex-1 min-w-[220px]" />
          <button type="button" className={primary} onClick={start} disabled={busy}>
            <span className="material-symbols-outlined text-[18px]">rocket_launch</span>
            Yayın iste
          </button>
        </div>
        {error && <p className="text-[13px] text-red-700">{error}</p>}
      </section>

      <section className={`${card} overflow-hidden`}>
        <div className="px-md py-3 border-b border-outline-variant font-semibold">Son yayınlar</div>
        {runs.length === 0 ? (
          <p className="p-md text-[13px] text-on-surface-variant">Henüz yayın yok.</p>
        ) : runs.map((run) => (
          <div key={run.id} className="px-md py-3 border-t border-outline-variant first:border-t-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-[13px]">
                <strong>#{run.run_number}</strong> · {runStatusText(run)} · {new Date(run.created_at).toLocaleString('tr-TR')} · {run.actor?.login}
                {run.status === 'waiting' && <span className="ml-2 px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[11px] font-semibold">SuperAdmin onayı bekleniyor</span>}
              </div>
              <a href={run.html_url} target="_blank" rel="noopener noreferrer" className="text-[12px] text-blue-700 underline">GitHub'da ayrıntı</a>
            </div>
            {(jobs[run.id] ?? []).map((job) => (
              <ol key={job.id} className="mt-2 grid grid-cols-1 md:grid-cols-2 gap-x-md gap-y-1 text-[12px]">
                {(job.steps ?? []).map((step) => (
                  <li key={step.number} className="flex items-center gap-1">
                    <span className={`material-symbols-outlined text-[16px] ${step.conclusion === 'failure' ? 'text-red-600' : step.conclusion === 'success' ? 'text-emerald-600' : 'text-on-surface-variant'}`}>
                      {step.conclusion === 'failure' ? 'error' : STEP_ICON[step.status] ?? 'radio_button_unchecked'}
                    </span>
                    {step.name}
                  </li>
                ))}
              </ol>
            ))}
          </div>
        ))}
      </section>
    </div>
  );
}

export { DEFAULT_REPO };
