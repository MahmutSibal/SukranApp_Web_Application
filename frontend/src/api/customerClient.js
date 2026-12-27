import { fetchApi } from './endpoints.js';

const STORAGE_KEY = 'sukran_qr_session';

// Müşteri QR oturumu, personel/işletme sahibi girişinden tamamen ayrı bir token
// deposunda tutulur — aynı tarayıcıda bir yönetici QR menüyü yeni sekmede açtığında
// kendi oturumunu ezmesin diye (api/client.js'teki paylaşılan depodan bilerek farklı).
let session = loadSession();

function loadSession() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function getCustomerSession() {
  return session;
}

export function setCustomerSession(next) {
  session = next;
  if (next) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } else {
    localStorage.removeItem(STORAGE_KEY);
  }
}

// Only clear the visit that actually expired. Another tab may have scanned a new QR.
export function endCustomerSession(visit) {
  if (!visit?.tableSessionId || visit !== session) return;
  session = null;
  const id = visit.tableSessionId;
  try {
    if (loadSession()?.tableSessionId === id) localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(`sukran_guest_${id}`);
    sessionStorage.removeItem(`sukran_ready_prompt_dismissed:${id}`);
  } catch { /* Storage may be unavailable in a private window. */ }
  window.dispatchEvent(new CustomEvent('sukran:visit-ended', { detail: id }));
}

export function isSessionValid(target = session) {
  return Boolean(target?.accessToken) && new Date(target.expiresAt) > new Date();
}

class CustomerApiError extends Error {
  constructor(status, body) {
    super(typeof body === 'string' ? body : body?.title ?? body?.message ?? (status === 429 ? 'Çok fazla deneme yapıldı. Lütfen birkaç dakika bekleyip tekrar deneyin.' : `İstek başarısız oldu (${status}).`));
    this.status = status;
    this.body = body;
  }
}

export { CustomerApiError };

async function safeJson(response) {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

export async function customerRequest(path, { method = 'GET', body } = {}) {
  const visit = session;
  const headers = { 'Content-Type': 'application/json' };
  if (session?.accessToken) {
    headers.Authorization = `Bearer ${session.accessToken}`;
  }

  const response = await fetchApi(path, {
    method,
    cache: 'no-store',
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  if (response.status === 401 || (response.status === 403 && path === '/auth/qr-session/current')) {
    endCustomerSession(visit);
  }
  if (!response.ok) {
    const errorBody = await safeJson(response);
    throw new CustomerApiError(response.status, errorBody);
  }

  if (response.status === 204) return null;
  return safeJson(response);
}

export const customerApi = {
  get: (path) => customerRequest(path, { method: 'GET' }),
  post: (path, body) => customerRequest(path, { method: 'POST', body }),
};
