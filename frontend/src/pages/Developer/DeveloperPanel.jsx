import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { fetchAllServerStatuses } from '../../api/developer.js';
import { CodeTab, DeployTab, LogsTab, SqlTab } from './DeveloperTools.jsx';

/**
 * Developer paneli (yalnızca Developer rolü, iki adımlı doğrulamayla).
 * Her backend sunucusu ayrı ayrı sorulur: kaynak kullanımı (CPU, bellek, iş parçacıkları),
 * açık kalma süresi, son yayın ve bağlı servislerin sağlığı (veritabanı, Redis, R2, görsel servisi,
 * WhatsApp, e-posta, PayTR, Turnstile, frontend). Otomatik yenilenir; CPU/bellek geçmişi grafikte tutulur.
 */

const REFRESH_OPTIONS = [
  { value: 0, label: 'Kapalı' },
  { value: 10, label: '10 sn' },
  { value: 30, label: '30 sn' },
  { value: 60, label: '1 dk' },
];
const HISTORY_LENGTH = 40;

const STATUS_META = {
  ok: { label: 'Çalışıyor', tone: 'bg-emerald-100 text-emerald-800 border-emerald-300', dot: 'bg-emerald-500', icon: 'check_circle' },
  degraded: { label: 'Sorunlu', tone: 'bg-amber-100 text-amber-800 border-amber-300', dot: 'bg-amber-500', icon: 'warning' },
  down: { label: 'Çalışmıyor', tone: 'bg-red-100 text-red-800 border-red-300', dot: 'bg-red-500', icon: 'error' },
  disabled: { label: 'Kapalı', tone: 'bg-slate-100 text-slate-600 border-slate-300', dot: 'bg-slate-400', icon: 'block' },
  unreachable: { label: 'Ulaşılamıyor', tone: 'bg-red-100 text-red-800 border-red-300', dot: 'bg-red-500', icon: 'cloud_off' },
};

const GROUP_ICON = {
  database: 'database',
  redis: 'hub',
  storage: 'cloud',
  media: 'image',
  whatsapp: 'chat',
  email: 'mail',
  payments: 'credit_card',
  security: 'verified_user',
  frontend: 'web',
};

function serverLabel(base, index, data) {
  const instance = data?.server?.instance;
  if (instance === 'primary') return 'Ana sunucu';
  if (instance === 'backup') return 'Yedek sunucu';
  if (instance) return instance;
  return index === 0 ? 'Ana sunucu' : `Sunucu ${index + 1}`;
}

function hostOf(base) {
  try {
    return new URL(base).host;
  } catch {
    return base;
  }
}

function formatUptime(seconds) {
  if (seconds == null) return '—';
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (d > 0) return `${d} g ${h} sa`;
  if (h > 0) return `${h} sa ${m} dk`;
  return `${m} dk`;
}

function formatDate(value) {
  if (!value) return '—';
  return new Date(value).toLocaleString('tr-TR', { dateStyle: 'short', timeStyle: 'short' });
}

function StatusChip({ status }) {
  const meta = STATUS_META[status] ?? STATUS_META.down;
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[12px] font-semibold ${meta.tone}`}>
      <span className="material-symbols-outlined text-[16px]">{meta.icon}</span>
      {meta.label}
    </span>
  );
}

function Sparkline({ values, max = 100, color = '#06402b' }) {
  if (!values || values.length < 2) {
    return <div className="h-10 text-[11px] text-on-surface-variant flex items-center">Veri toplanıyor…</div>;
  }
  const width = 220;
  const height = 40;
  const top = Math.max(max, ...values, 1);
  const step = width / (HISTORY_LENGTH - 1);
  const offset = (HISTORY_LENGTH - values.length) * step;
  const points = values
    .map((value, index) => `${(offset + index * step).toFixed(1)},${(height - (value / top) * (height - 4) - 2).toFixed(1)}`)
    .join(' ');
  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-10" preserveAspectRatio="none" aria-hidden="true">
      <polyline points={points} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

function Meter({ label, value, max, unit, warnAt = 0.7, dangerAt = 0.9 }) {
  const ratio = max ? Math.min(value / max, 1) : null;
  const tone = ratio == null ? 'bg-primary-container' : ratio >= dangerAt ? 'bg-red-500' : ratio >= warnAt ? 'bg-amber-500' : 'bg-emerald-500';
  return (
    <div className="flex flex-col gap-1">
      <div className="flex justify-between text-[12px] text-on-surface-variant">
        <span>{label}</span>
        <span className="font-semibold text-on-background">
          {value}
          {unit}
          {max ? ` / ${max}${unit}` : ''}
        </span>
      </div>
      {ratio != null && (
        <div className="h-2 rounded-full bg-surface-container-high overflow-hidden">
          <div className={`h-full ${tone}`} style={{ width: `${Math.max(ratio * 100, 2)}%` }} />
        </div>
      )}
    </div>
  );
}

function ServerCard({ title, base, entry, history }) {
  const server = entry?.data?.server;
  return (
    <section data-tour="server-card" className="bg-surface-container-lowest border border-outline-variant rounded-xl p-md ambient-shadow flex flex-col gap-md">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-headline-sm text-headline-sm text-on-background flex items-center gap-2">
            <span className="material-symbols-outlined">dns</span>
            {title}
          </h3>
          <p className="text-[12px] text-on-surface-variant break-all">{hostOf(base)}</p>
        </div>
        <StatusChip status={entry?.error ? 'unreachable' : 'ok'} />
      </div>

      {entry?.error ? (
        <p className="text-error text-body-sm">Sunucuya ulaşılamadı: {entry.error}</p>
      ) : server ? (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-md">
            <div className="flex flex-col gap-1">
              <Meter label="İşlemci (CPU)" value={server.cpuPercent} max={100} unit="%" />
              <Sparkline values={history?.cpu} max={100} color="#b45309" />
            </div>
            <div className="flex flex-col gap-1">
              <Meter label="Bellek" value={server.memoryMb} max={server.memoryLimitMb} unit=" MB" />
              <Sparkline values={history?.memory} max={server.memoryLimitMb ?? Math.max(...(history?.memory ?? [1]))} color="#06402b" />
            </div>
          </div>

          <dl className="grid grid-cols-2 md:grid-cols-3 gap-x-md gap-y-2 text-[13px]">
            <Info label="GPU" value={server.gpu ?? 'Yok (paylaşımlı sunucu)'} />
            <Info label="Çekirdek" value={server.processorCount} />
            <Info label=".NET heap" value={`${server.managedHeapMb} MB`} />
            <Info label="İş parçacığı" value={`${server.threadCount} (meşgul ${server.busyWorkerThreads})`} />
            <Info label="Çöp toplama" value={server.gcCollections} />
            <Info label="Açık kalma" value={formatUptime(server.uptimeSeconds)} />
            <Info label="Son yayın" value={formatDate(server.deployedAtUtc)} />
            <Info label="Ortam" value={server.environment} />
            <Info label="Çalışma zamanı" value={server.runtime} />
          </dl>
        </>
      ) : (
        <p className="text-on-surface-variant text-body-sm">Yükleniyor…</p>
      )}
    </section>
  );
}

function Info({ label, value }) {
  return (
    <div className="min-w-0">
      <dt className="text-on-surface-variant text-[11px] uppercase tracking-wide">{label}</dt>
      <dd className="text-on-background font-medium truncate" title={String(value ?? '')}>{value ?? '—'}</dd>
    </div>
  );
}

export default function DeveloperPanel() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [state, setState] = useState({ active: null, results: [] });
  const [isLoading, setIsLoading] = useState(true);
  const [lastChecked, setLastChecked] = useState(null);
  const [refreshSeconds, setRefreshSeconds] = useState(30);
  const historyRef = useRef({});
  const [history, setHistory] = useState({});
  const inFlight = useRef(false);
  const [tab, setTab] = useState('status');
  const [newVersion, setNewVersion] = useState(false);

  const load = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    try {
      const next = await fetchAllServerStatuses();
      for (const entry of next.results) {
        const server = entry.data?.server;
        if (!server) continue;
        const previous = historyRef.current[entry.base] ?? { cpu: [], memory: [] };
        historyRef.current[entry.base] = {
          cpu: [...previous.cpu, server.cpuPercent].slice(-HISTORY_LENGTH),
          memory: [...previous.memory, server.memoryMb].slice(-HISTORY_LENGTH),
        };
      }
      setHistory({ ...historyRef.current });
      setState(next);
      setLastChecked(new Date());
    } finally {
      inFlight.current = false;
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!refreshSeconds) return undefined;
    const timer = setInterval(() => {
      // Sekme arka plandayken sunucuları boşuna yormasın.
      if (document.visibilityState === 'visible') load();
    }, refreshSeconds * 1000);
    return () => clearInterval(timer);
  }, [refreshSeconds, load]);

  // Servis × sunucu tablosu: her backend kendi bakış açısından kontrol eder.
  const serviceRows = useMemo(() => {
    const rows = new Map();
    state.results.forEach((entry, index) => {
      (entry.data?.services ?? []).forEach((service) => {
        if (!rows.has(service.name)) rows.set(service.name, { name: service.name, group: service.group, byServer: {} });
        rows.get(service.name).byServer[index] = service;
      });
    });
    return [...rows.values()];
  }, [state.results]);

  const summary = useMemo(() => {
    const counts = { ok: 0, degraded: 0, down: 0, disabled: 0 };
    const reachable = state.results.filter((entry) => !entry.error).length;
    serviceRows.forEach((row) => {
      const statuses = Object.values(row.byServer).map((service) => service.status);
      const worst = ['down', 'degraded', 'ok', 'disabled'].find((status) => statuses.includes(status)) ?? 'disabled';
      counts[worst] += 1;
    });
    const overall = reachable < state.results.length || counts.down > 0 ? 'down' : counts.degraded > 0 ? 'degraded' : 'ok';
    return { counts, reachable, total: state.results.length, overall };
  }, [serviceRows, state.results]);

  const handleLogout = async () => {
    await logout();
    navigate('/giris-yap', { replace: true });
  };

  const overallMeta = {
    ok: { text: 'Bütün sistemler çalışıyor', tone: 'bg-emerald-600' },
    degraded: { text: 'Bazı servislerde sorun var', tone: 'bg-amber-600' },
    down: { text: 'Çalışmayan servis var', tone: 'bg-red-600' },
  }[summary.overall];

  return (
    <div className="min-h-screen bg-background text-on-background font-body-md">
      <header className="bg-[#0f172a] text-white">
        <div className="max-w-[1400px] mx-auto px-4 md:px-gutter h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img src="/sukranapp.webp?v=3" alt="" className="w-9 h-9 rounded-lg bg-white" />
            <div className="min-w-0">
              <p className="font-semibold leading-tight">Şükran App · Developer Paneli</p>
              <p className="text-[12px] text-slate-300 truncate">Geliştirici kokpiti · {user?.email}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {tab === 'status' && (<>
            <label className="hidden sm:flex items-center gap-2 text-[12px] text-slate-300">
              Yenileme
              <select
                value={refreshSeconds}
                onChange={(event) => setRefreshSeconds(Number(event.target.value))}
                className="bg-slate-800 border border-slate-600 rounded-md px-2 py-1 text-white"
              >
                {REFRESH_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
            </label>
            <button type="button" onClick={load} className="flex items-center gap-1 px-3 py-1.5 rounded-md bg-slate-700 hover:bg-slate-600 text-[13px]">
              <span className="material-symbols-outlined text-[18px]">refresh</span>
              Yenile
            </button>
            </>)}
            <button type="button" onClick={handleLogout} className="flex items-center gap-1 px-3 py-1.5 rounded-md border border-slate-600 hover:bg-slate-800 text-[13px]">
              <span className="material-symbols-outlined text-[18px]">logout</span>
              Çıkış
            </button>
          </div>
        </div>
        <nav className="max-w-[1400px] mx-auto px-4 md:px-gutter flex gap-1 overflow-x-auto" aria-label="Developer sekmeleri">
          {[
            ['status', 'monitor_heart', 'Sistem Durumu'],
            ['logs', 'terminal', 'Canlı Loglar'],
            ['sql', 'database', 'SQL Konsolu'],
            ['code', 'code', 'Kod & GitHub'],
            ['deploy', 'rocket_launch', 'Yayın'],
          ].map(([key, icon, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`flex items-center gap-1 px-3 py-2 text-[13px] whitespace-nowrap border-b-2 ${tab === key ? 'border-amber-400 text-white' : 'border-transparent text-slate-400 hover:text-slate-200'}`}
            >
              <span className="material-symbols-outlined text-[18px]">{icon}</span>
              {label}
            </button>
          ))}
        </nav>
      </header>

      {newVersion && (
        <div className="bg-emerald-600 text-white text-[13px]">
          <div className="max-w-[1400px] mx-auto px-4 md:px-gutter py-2 flex items-center justify-between gap-2">
            <span>Yayın tamamlandı: sitenin yeni sürümü yayında. Paneli yeni sürüme geçirmek için yenileyin.</span>
            <button type="button" onClick={() => window.location.reload()} className="px-3 py-1 rounded-md bg-white text-emerald-800 font-semibold">Yenile</button>
          </div>
        </div>
      )}

      {tab !== 'status' ? (
        <main className="max-w-[1400px] mx-auto px-4 md:px-gutter py-lg flex flex-col gap-lg">
          {tab === 'logs' && <LogsTab />}
          {tab === 'sql' && <SqlTab />}
          {tab === 'code' && <CodeTab />}
          {tab === 'deploy' && <DeployTab onDeployed={() => setNewVersion(true)} />}
        </main>
      ) : (
      <main className="max-w-[1400px] mx-auto px-4 md:px-gutter py-lg flex flex-col gap-lg">
        {isLoading ? (
          <p className="text-on-surface-variant">Sunucular yoklanıyor…</p>
        ) : (
          <>
            <section className={`rounded-xl text-white px-md py-md flex flex-wrap items-center justify-between gap-md ${overallMeta.tone}`}>
              <div className="flex items-center gap-3">
                <span className="material-symbols-outlined text-[32px]">{summary.overall === 'ok' ? 'task_alt' : 'report'}</span>
                <div>
                  <p className="font-headline-sm text-headline-sm">{overallMeta.text}</p>
                  <p className="text-[13px] opacity-90">
                    Son kontrol: {lastChecked ? lastChecked.toLocaleTimeString('tr-TR') : '—'}
                    {refreshSeconds ? ` · ${refreshSeconds} sn'de bir yenileniyor` : ' · otomatik yenileme kapalı'}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 text-[13px]">
                <SummaryPill label="Sunucu" value={`${summary.reachable}/${summary.total}`} />
                <SummaryPill label="Çalışıyor" value={summary.counts.ok} />
                <SummaryPill label="Sorunlu" value={summary.counts.degraded} />
                <SummaryPill label="Çalışmıyor" value={summary.counts.down} />
                <SummaryPill label="Kapalı" value={summary.counts.disabled} />
              </div>
            </section>

            <section className="grid grid-cols-1 xl:grid-cols-2 gap-lg">
              {state.results.map((entry, index) => (
                <ServerCard
                  key={entry.base}
                  title={`${serverLabel(entry.base, index, entry.data)}${entry.base === state.active ? ' · bu tarayıcı bağlı' : ''}`}
                  base={entry.base}
                  entry={entry}
                  history={history[entry.base]}
                />
              ))}
            </section>

            <section className="bg-surface-container-lowest border border-outline-variant rounded-xl ambient-shadow overflow-hidden">
              <div className="px-md py-3 border-b border-outline-variant flex items-center gap-2">
                <span className="material-symbols-outlined">monitor_heart</span>
                <h3 className="font-headline-sm text-headline-sm">Servisler</h3>
                <span className="text-[12px] text-on-surface-variant">Her sunucu kendi bağlantısını ayrı kontrol eder</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-[13px]">
                  <thead className="bg-surface-container-low text-on-surface-variant text-left">
                    <tr>
                      <th className="px-md py-2 font-semibold">Servis</th>
                      {state.results.map((entry, index) => (
                        <th key={entry.base} className="px-md py-2 font-semibold">{serverLabel(entry.base, index, entry.data)}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {serviceRows.map((row) => (
                      <tr key={row.name} className="border-t border-outline-variant align-top">
                        <td className="px-md py-3 font-medium whitespace-nowrap">
                          <span className="inline-flex items-center gap-2">
                            <span className="material-symbols-outlined text-[18px] text-on-surface-variant">{GROUP_ICON[row.group] ?? 'settings'}</span>
                            {row.name}
                          </span>
                        </td>
                        {state.results.map((entry, index) => {
                          const service = row.byServer[index];
                          return (
                            <td key={entry.base} className="px-md py-3">
                              {entry.error ? (
                                <StatusChip status="unreachable" />
                              ) : service ? (
                                <div className="flex flex-col gap-1">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <StatusChip status={service.status} />
                                    {service.latencyMs != null && service.status !== 'disabled' && (
                                      <span className={`text-[12px] ${service.latencyMs > 1500 ? 'text-amber-700' : 'text-on-surface-variant'}`}>{service.latencyMs} ms</span>
                                    )}
                                  </div>
                                  <span className="text-[12px] text-on-surface-variant break-words">{service.detail}</span>
                                </div>
                              ) : (
                                <span className="text-on-surface-variant">—</span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <p className="text-[12px] text-on-surface-variant">
              Bu panel yalnızca Developer rolüne açıktır ve iki adımlı doğrulamayla girilir. Gizli değerler
              (parola, anahtar, bağlantı dizesi) hiçbir zaman gösterilmez. GPU: paylaşımlı IIS barındırmada
              sunucularda GPU bulunmaz.
            </p>
          </>
        )}
      </main>
      )}
    </div>
  );
}

function SummaryPill({ label, value }) {
  return (
    <span className="px-3 py-1 rounded-full bg-white/15 border border-white/25">
      {label}: <strong>{value}</strong>
    </span>
  );
}
