import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Editor from '@monaco-editor/react';
import { ApiError } from '../../api/client.js';
import FileTree from './FileTree.jsx';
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

  const changeRepo = () => {
    const next = window.prompt('Depo (sahip/depo):', getRepo());
    if (!next || !/^[\w.-]+\/[\w.-]+$/.test(next.trim())) return;
    setRepo(next.trim());
    setRepoValue(next.trim());
    onChange?.();
  };

  if (hasToken && login) {
    return (
      <div className="flex flex-wrap items-center gap-2 text-[13px]">
        <span className="material-symbols-outlined text-[18px] text-emerald-700">link</span>
        GitHub: <strong>{login}</strong> · {getRepo()}
        <button type="button" className={secondary} onClick={changeRepo}>Depoyu değiştir</button>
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

/** Kullanıcının yazdığı yolu doğrular ve normalleştirir ("a/b.cs"). Geçersizse hata metni döner. */
function normalizePath(input) {
  const path = (input ?? '').trim().replace(/\\/g, '/').replace(/^\/+/, '').replace(/\/+/g, '/');
  if (!path) return { error: 'Dosya yolu boş olamaz.' };
  if (path.endsWith('/')) return { error: 'Yol bir dosya adıyla bitmeli (ör. klasor/dosya.cs).' };
  if (path.split('/').some((part) => part === '.' || part === '..' || part === '')) return { error: 'Yolda “.” ya da “..” kullanılamaz.' };
  if (/[<>:"|?*]/.test(path)) return { error: 'Yolda < > : " | ? * karakterleri kullanılamaz.' };
  if (path.startsWith('.git/')) return { error: '.git klasörüne dosya eklenemez.' };
  return { path };
}

/**
 * Kod düzenleme. Bütün işlemler (düzenleme, yeni dosya, silme, yeniden adlandırma) önce "bekleyen
 * değişiklik" olarak tutulur ve her biri geri alınabilir; "Onaya gönder" hepsini tek commit + tek PR olarak
 * Developer'ın kendi dalına yazar. main'e girmesi ve yayın SuperAdmin onayına bağlıdır.
 */
export function CodeTab() {
  const [connected, setConnected] = useState(Boolean(getGitHubToken()));
  const [repoVersion, setRepoVersion] = useState(0);
  const [remote, setRemote] = useState([]); // GitHub'daki dosyalar: [{ path, sha, size }]
  const [search, setSearch] = useState('');
  const [buffers, setBuffers] = useState({}); // path -> { original, content, isNew } (açılmış/oluşturulmuş dosyalar)
  const [openTabs, setOpenTabs] = useState([]); // açık sekmelerin yolları
  const [active, setActive] = useState(null);
  const [deleted, setDeleted] = useState([]); // GitHub'daki silinecek yollar
  const [renames, setRenames] = useState([]); // [{ from, to, sha }] (GitHub'daki dosyanın yeni yolu)
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [proposal, setProposal] = useState(null); // { title, description } | { pr }

  const onConnectionChange = () => {
    setConnected(Boolean(getGitHubToken()));
    setRepoVersion((value) => value + 1);
  };

  const resetChanges = () => {
    setBuffers({});
    setOpenTabs([]);
    setActive(null);
    setDeleted([]);
    setRenames([]);
  };

  const loadTree = useCallback(() => {
    github.tree(DEFAULT_BRANCH)
      .then((list) => {
        setRemote(list);
        setError('');
      })
      .catch((err) => setError(errorText(err)));
  }, []);

  useEffect(() => {
    if (!connected) return undefined;
    const timer = setTimeout(loadTree, 0);
    return () => clearTimeout(timer);
  }, [connected, loadTree, repoVersion]);

  // Ağaçta görünen dosyalar: GitHub'dakiler − silinenler − yeniden adlandırılanların eski yolu + yeni yollar + yeni dosyalar.
  const remoteByPath = useMemo(() => new Map(remote.map((file) => [file.path, file])), [remote]);
  const renameByTarget = useMemo(() => new Map(renames.map((item) => [item.to, item])), [renames]);
  const visibleFiles = useMemo(() => {
    const hidden = new Set([...deleted, ...renames.map((item) => item.from)]);
    const list = remote.filter((file) => !hidden.has(file.path));
    for (const item of renames) list.push({ path: item.to, sha: item.sha, size: remoteByPath.get(item.from)?.size ?? 0 });
    for (const [path, buffer] of Object.entries(buffers)) {
      if (buffer.isNew) list.push({ path, sha: null, size: buffer.content.length });
    }
    return list;
  }, [remote, deleted, renames, buffers, remoteByPath]);
  const visiblePaths = useMemo(() => new Set(visibleFiles.map((file) => file.path)), [visibleFiles]);

  const statusByPath = useMemo(() => {
    const map = new Map();
    for (const item of renames) map.set(item.to, 'renamed');
    for (const [path, buffer] of Object.entries(buffers)) {
      if (buffer.isNew) map.set(path, 'new');
      else if (buffer.content !== buffer.original && !map.has(path)) map.set(path, 'modified');
    }
    return map;
  }, [renames, buffers]);

  const pending = useMemo(() => {
    const list = [];
    for (const [path, buffer] of Object.entries(buffers)) {
      if (buffer.isNew) list.push({ kind: 'new', path });
      else if (buffer.content !== buffer.original && !renameByTarget.has(path)) list.push({ kind: 'modified', path });
    }
    for (const item of renames) list.push({ kind: 'renamed', path: item.to, from: item.from, edited: buffers[item.to] && buffers[item.to].content !== buffers[item.to].original });
    for (const path of deleted) list.push({ kind: 'deleted', path });
    return list.sort((a, b) => a.path.localeCompare(b.path, 'tr'));
  }, [buffers, renames, deleted, renameByTarget]);

  const openFile = async (file) => {
    setError('');
    if (!buffers[file.path]) {
      if (file.size > 1_000_000) {
        setError('Bu dosya editörde açılamayacak kadar büyük (1 MB üstü).');
        return;
      }
      try {
        const content = await github.file(file.sha);
        setBuffers((current) => ({ ...current, [file.path]: { original: content, content, isNew: false } }));
      } catch (err) {
        setError(errorText(err));
        return;
      }
    }
    setOpenTabs((tabs) => (tabs.includes(file.path) ? tabs : [...tabs, file.path]));
    setActive(file.path);
  };

  const closeTab = (path) => {
    setOpenTabs((tabs) => tabs.filter((tab) => tab !== path));
    if (active === path) setActive(openTabs.find((tab) => tab !== path) ?? null);
  };

  const createFile = (folder = '') => {
    const input = window.prompt('Yeni dosyanın yolu (klasörler “/” ile ayrılır):', folder ? `${folder}/` : '');
    if (input === null) return;
    const { path, error: invalid } = normalizePath(input);
    if (invalid) return setError(invalid);
    if (visiblePaths.has(path)) return setError(`${path} zaten var.`);
    // Silinmek üzere işaretlenmiş bir dosya yeniden oluşturuluyorsa silme işareti kalkar, içerik yeni olur.
    setDeleted((list) => list.filter((item) => item !== path));
    const existing = remoteByPath.get(path);
    setBuffers((current) => ({ ...current, [path]: existing ? { original: null, content: '', isNew: false } : { original: '', content: '', isNew: true } }));
    setOpenTabs((tabs) => (tabs.includes(path) ? tabs : [...tabs, path]));
    setActive(path);
    setError('');
  };

  const renameFile = (file) => {
    const input = window.prompt(`“${file.path}” için yeni yol:`, file.path);
    if (input === null) return;
    const { path: target, error: invalid } = normalizePath(input);
    if (invalid) return setError(invalid);
    if (target === file.path) return;
    if (visiblePaths.has(target)) return setError(`${target} zaten var.`);

    const buffer = buffers[file.path];
    const moveBuffer = () => {
      if (!buffer) return;
      setBuffers((current) => {
        const next = { ...current, [target]: buffer };
        delete next[file.path];
        return next;
      });
    };

    if (buffer?.isNew) {
      moveBuffer();
    } else {
      const existingRename = renameByTarget.get(file.path);
      const from = existingRename ? existingRename.from : file.path;
      const sha = existingRename ? existingRename.sha : remoteByPath.get(file.path)?.sha;
      setRenames((list) => [...list.filter((item) => item.to !== file.path), ...(from === target ? [] : [{ from, to: target, sha }])]);
      moveBuffer();
    }
    setOpenTabs((tabs) => tabs.map((tab) => (tab === file.path ? target : tab)));
    if (active === file.path) setActive(target);
    setError('');
  };

  const deleteFile = (file) => {
    if (!window.confirm(`“${file.path}” silinsin mi? (Onaya gönderilene kadar geri alınabilir.)`)) return;
    const buffer = buffers[file.path];
    const existingRename = renameByTarget.get(file.path);
    if (buffer) {
      setBuffers((current) => {
        const next = { ...current };
        delete next[file.path];
        return next;
      });
    }
    if (existingRename) {
      setRenames((list) => list.filter((item) => item.to !== file.path));
      setDeleted((list) => [...new Set([...list, existingRename.from])]);
    } else if (!buffer?.isNew) {
      setDeleted((list) => [...new Set([...list, file.path])]);
    }
    closeTab(file.path);
  };

  const undo = (item) => {
    if (item.kind === 'deleted') setDeleted((list) => list.filter((path) => path !== item.path));
    if (item.kind === 'new' || item.kind === 'modified') {
      setBuffers((current) => {
        const next = { ...current };
        if (item.kind === 'new' || next[item.path]?.original === null) delete next[item.path];
        else next[item.path] = { ...next[item.path], content: next[item.path].original };
        return next;
      });
      if (item.kind === 'new') closeTab(item.path);
    }
    if (item.kind === 'renamed') {
      setRenames((list) => list.filter((rename) => rename.to !== item.path));
      setBuffers((current) => {
        if (!current[item.path]) return current;
        const next = { ...current, [item.from]: current[item.path] };
        delete next[item.path];
        return next;
      });
      setOpenTabs((tabs) => tabs.map((tab) => (tab === item.path ? item.from : tab)));
      if (active === item.path) setActive(item.from);
    }
  };

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const files = [];
      const copies = [];
      for (const [path, buffer] of Object.entries(buffers)) {
        const renamed = renameByTarget.get(path);
        const changedContent = buffer.isNew || buffer.content !== buffer.original;
        if (renamed) {
          if (changedContent) files.push({ path, content: buffer.content });
        } else if (changedContent) {
          files.push({ path, content: buffer.content });
        }
      }
      for (const item of renames) {
        const buffer = buffers[item.to];
        if (!buffer || buffer.content === buffer.original) copies.push({ path: item.to, sha: item.sha });
      }
      const deletes = [...deleted, ...renames.map((item) => item.from)];
      const pr = await github.proposeChanges({ files, copies, deletes, title: proposal.title.trim(), description: proposal.description.trim() });
      resetChanges();
      setProposal({ pr });
      loadTree();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  if (!connected) return <GitHubConnect onChange={onConnectionChange} />;

  const current = active ? buffers[active] : null;
  const kindText = { new: 'Yeni', modified: 'Düzenlendi', renamed: 'Yeniden adlandırıldı', deleted: 'Silinecek' };
  const kindTone = { new: 'text-emerald-700', modified: 'text-amber-700', renamed: 'text-sky-700', deleted: 'text-red-700' };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <GitHubConnect onChange={onConnectionChange} />
        <div className="flex items-center gap-2">
          <span className="text-[12px] text-on-surface-variant">{pending.length} bekleyen değişiklik</span>
          <button type="button" className={primary} disabled={!pending.length} onClick={() => setProposal({ title: '', description: '' })}>
            <span className="material-symbols-outlined text-[18px]">send</span>
            Onaya gönder (Pull Request)
          </button>
        </div>
      </div>

      {error && <p className="text-[13px] text-red-700 bg-red-50 px-3 py-2 rounded">{error}</p>}

      <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-3">
        <aside className={`${card} p-2 flex flex-col gap-2 h-[70vh]`}>
          <div className="flex gap-1">
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Dosya ara (ör. Program.cs)" className="border border-outline-variant rounded-md px-2 py-1 text-[13px] flex-1 min-w-0" />
            <button type="button" className={secondary} onClick={() => createFile('')} title="Yeni dosya"><span className="material-symbols-outlined text-[18px]">note_add</span></button>
            <button type="button" className={secondary} onClick={loadTree} title="GitHub'dan yenile"><span className="material-symbols-outlined text-[18px]">refresh</span></button>
          </div>
          <FileTree
            files={visibleFiles}
            search={search}
            activePath={active}
            statusByPath={statusByPath}
            actions={{ onOpenFile: openFile, onNewFile: createFile, onRename: renameFile, onDelete: deleteFile }}
          />
          {pending.length > 0 && (
            <div className="border-t border-outline-variant pt-2 max-h-[30%] overflow-y-auto">
              <p className="text-[11px] font-semibold text-on-surface-variant px-1 mb-1">Bekleyen değişiklikler</p>
              <ul className="text-[12px] flex flex-col gap-0.5">
                {pending.map((item) => (
                  <li key={`${item.kind}:${item.path}`} className="flex items-center gap-1 px-1">
                    <span className={`text-[10px] font-semibold w-[88px] shrink-0 ${kindTone[item.kind]}`}>{kindText[item.kind]}{item.edited ? ' + düzenlendi' : ''}</span>
                    <span className="font-mono truncate flex-1" title={item.from ? `${item.from} → ${item.path}` : item.path}>{item.path.split('/').pop()}</span>
                    <button type="button" onClick={() => undo(item)} className="text-on-surface-variant hover:text-on-background" title="Geri al" aria-label="Geri al">
                      <span className="material-symbols-outlined text-[15px]">undo</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </aside>

        <section className={`${card} flex flex-col h-[70vh] overflow-hidden`}>
          <div className="flex overflow-x-auto border-b border-outline-variant text-[12px]">
            {openTabs.map((path) => (
              <div key={path} className={`flex items-center gap-1 px-3 py-2 border-r border-outline-variant whitespace-nowrap ${active === path ? 'bg-surface-container-high' : ''}`}>
                <button type="button" onClick={() => setActive(path)} title={path}>
                  {path.split('/').pop()}
                  {statusByPath.has(path) && <span className={`ml-1 text-[10px] font-bold ${kindTone[statusByPath.get(path) === 'renamed' ? 'renamed' : statusByPath.get(path)]}`}>{{ new: 'Y', modified: 'D', renamed: 'A' }[statusByPath.get(path)]}</span>}
                </button>
                <button type="button" onClick={() => closeTab(path)} aria-label="Sekmeyi kapat" title="Sekmeyi kapat (değişiklikler bekleyenlerde kalır)">
                  <span className="material-symbols-outlined text-[16px]">close</span>
                </button>
              </div>
            ))}
          </div>
          {current && active ? (
            <Editor
              height="100%"
              path={active}
              language={languageOf(active)}
              value={current.content}
              onChange={(value) => setBuffers((all) => ({ ...all, [active]: { ...all[active], content: value ?? '' } }))}
              options={{ fontSize: 13, minimap: { enabled: true }, scrollBeyondLastLine: false, tabSize: 2 }}
            />
          ) : (
            <p className="p-md text-on-surface-variant text-[13px]">
              Soldan bir dosya seçin ya da yeni dosya oluşturun. Dosyanın üzerine gelince yeniden adlandırma ve silme, klasörün üzerine gelince
              o klasörde yeni dosya düğmesi çıkar. Değişiklikler kendi dalınıza gider ve SuperAdmin onayı olmadan ne main'e girer ne de yayınlanır.
            </p>
          )}
        </section>
      </div>

      {proposal && (
        <div className="fixed inset-0 z-[1700] bg-black/50 flex items-center justify-center p-4">
          {proposal.pr ? (
            <div className={`${card} bg-white p-md max-w-[520px] w-full flex flex-col gap-3`}>
              <h3 className="font-semibold text-[16px]">Onaya gönderildi</h3>
              <p className="text-[13px]">Değişiklik isteği #{proposal.pr.number} açıldı. SuperAdmin onaylayıp birleştirdikten sonra Yayın sekmesinden yayın istenebilir (yayın da SuperAdmin onayı ister).</p>
              <a href={proposal.pr.html_url} target="_blank" rel="noopener noreferrer" className="text-[13px] text-blue-700 underline">GitHub'da aç</a>
              <button type="button" className={`${primary} self-end`} onClick={() => setProposal(null)}>Tamam</button>
            </div>
          ) : (
            <form onSubmit={submit} className={`${card} bg-white p-md max-w-[560px] w-full flex flex-col gap-3`}>
              <h3 className="font-semibold text-[16px]">Değişiklikleri onaya gönder</h3>
              <ul className="text-[12px] font-mono bg-surface-container-low rounded p-2 max-h-[160px] overflow-y-auto">
                {pending.map((item) => (
                  <li key={`${item.kind}:${item.path}`}>
                    <span className={kindTone[item.kind]}>{kindText[item.kind]}</span>: {item.from ? `${item.from} → ` : ''}{item.path}
                  </li>
                ))}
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
