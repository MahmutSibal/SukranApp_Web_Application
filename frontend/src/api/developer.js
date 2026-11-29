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
