import { apiRequest, getTokens } from './client.js';
import { getApiBase, getApiBases } from './endpoints.js';

/**
 * SuperAdmin > Developer: her backend'in kendi durumu (kaynak kullanımı + bağlı servisler).
 * Aktif sunucu normal istemciyle sorulur (gerekirse jeton yenilenir); diğerleri aynı jetonla
 * doğrudan sorulur — iki sunucu aynı imza anahtarını kullandığı için jeton ikisinde de geçer.
 */
export async function fetchAllServerStatuses() {
  const active = getApiBase();
  const results = await Promise.all(
    getApiBases().map(async (base) => {
      try {
        if (base === active) {
          return { base, data: await apiRequest('/developer/status') };
        }
        const token = getTokens()?.accessToken;
        const response = await fetch(`${base}/developer/status`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
          cache: 'no-store',
          signal: AbortSignal.timeout(20000),
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return { base, data: await response.json() };
      } catch (error) {
        return { base, error: error?.message ?? 'Ulaşılamadı' };
      }
    }),
  );
  return { active, results };
}

/** Bu (aktif) sunucunun son log satırları. */
export const fetchDeveloperLogs = () => apiRequest('/developer/logs');

/** Salt okunur SQL konsolu. */
export const developerSql = {
  tables: () => apiRequest('/developer/sql/tables'),
  query: (sql) => apiRequest('/developer/sql/query', { method: 'POST', body: { sql } }),
};

/**
 * Canlı log akışı (SignalR /hubs/developer). Redis backplane açıkken iki sunucunun kayıtları da gelir.
 * Bağlantı koparsa (ör. yayın sırasında sunucu yeniden başlarken) kendiliğinden yeniden bağlanır.
 */
export async function connectDeveloperLogs({ onLog, onState }) {
  const { HubConnectionBuilder, HttpTransportType, LogLevel } = await import('@microsoft/signalr');
  const base = getApiBase().replace(/\/api\/?$/, '');
  const connection = new HubConnectionBuilder()
    .withUrl(`${base}/hubs/developer`, {
      accessTokenFactory: () => getTokens()?.accessToken ?? '',
      transport: HttpTransportType.WebSockets | HttpTransportType.LongPolling,
    })
    .withAutomaticReconnect([0, 2000, 5000, 10000, 30000, 30000, 60000])
    .configureLogging(LogLevel.None)
    .build();

  connection.on('log', onLog);
  connection.onreconnecting(() => onState?.('reconnecting'));
  connection.onreconnected(() => onState?.('connected'));
  connection.onclose(() => onState?.('disconnected'));

  onState?.('connecting');
  try {
    await connection.start();
    onState?.('connected');
  } catch {
    onState?.('disconnected');
  }
  return () => connection.stop();
}
