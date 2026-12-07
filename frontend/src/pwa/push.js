import { apiRequest } from '../api/client.js';
import { customerRequest } from '../api/customerClient.js';

/**
 * Web Push yardımcıları. Personel (apiRequest, hesap oturumu) ve masadaki müşteri
 * (customerRequest, QR oturumu) aynı tarayıcı aboneliğini farklı oturumlarla sunucuya kaydeder.
 * İzin yalnızca kullanıcı bir düğmeye bastığında istenir.
 */

export function registerServiceWorker() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {
      // Service worker kurulamazsa site eskisi gibi çalışır; yalnızca bildirim ve çevrimdışı sayfa olmaz.
    });
  });
}

export function isPushSupported() {
  return typeof window !== 'undefined'
    && 'serviceWorker' in navigator
    && 'PushManager' in window
    && 'Notification' in window;
}

/** iPhone/iPad'de bildirim yalnızca uygulama ana ekrana eklenip oradan açılınca çalışır (iOS 16.4+). */
export function needsHomeScreenInstall() {
  const ua = navigator.userAgent || '';
  const isIos = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const standalone = window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true;
  return isIos && !standalone;
}

export function permissionState() {
  return 'Notification' in window ? Notification.permission : 'denied';
}

let publicKeyPromise = null;

/** Sunucuda bildirimler açık mı; açıksa VAPID açık anahtarı. */
export function fetchPushConfig() {
  if (!publicKeyPromise) {
    publicKeyPromise = apiRequest('/push/public-key', { auth: false })
      .then((data) => ({ enabled: Boolean(data?.enabled && data?.publicKey), publicKey: data?.publicKey ?? null }))
      .catch(() => {
        publicKeyPromise = null;
        return { enabled: false, publicKey: null };
      });
  }
  return publicKeyPromise;
}

function base64UrlToUint8Array(value) {
  const padding = '='.repeat((4 - (value.length % 4)) % 4);
  const raw = atob((value + padding).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (char) => char.charCodeAt(0));
}

async function readyRegistration() {
  const existing = await navigator.serviceWorker.getRegistration('/');
  if (existing) return navigator.serviceWorker.ready;
  // Geliştirme ortamında service worker kayıtlı değildir; bildirim denemesi için burada kaydedilir.
  await navigator.serviceWorker.register('/sw.js', { scope: '/' });
  return navigator.serviceWorker.ready;
}

export async function currentSubscription() {
  if (!isPushSupported()) return null;
  const registration = await navigator.serviceWorker.getRegistration('/');
  return registration ? registration.pushManager.getSubscription() : null;
}

function toPayload(subscription) {
  const json = subscription.toJSON();
  return { endpoint: json.endpoint, p256dh: json.keys?.p256dh, auth: json.keys?.auth };
}

/**
 * İzin ister, tarayıcı aboneliği oluşturur ve sunucuya kaydeder.
 * audience: 'staff' (hesap oturumu) ya da 'customer' (QR oturumu).
 * Dönüş: 'granted' | 'denied' | 'unsupported' | 'disabled' | 'install-required'.
 */
export async function enablePush(audience) {
  if (!isPushSupported()) return needsHomeScreenInstall() ? 'install-required' : 'unsupported';
  const config = await fetchPushConfig();
  if (!config.enabled) return 'disabled';

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return 'denied';

  const registration = await readyRegistration();
  let subscription = await registration.pushManager.getSubscription();
  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: base64UrlToUint8Array(config.publicKey),
    });
  }

  const request = audience === 'customer' ? customerRequest : apiRequest;
  await request('/push/subscriptions', { method: 'POST', body: toPayload(subscription) });
  return 'granted';
}

/** Bu cihazın bildirimlerini kapatır: sunucudaki kayıt silinir, tarayıcı aboneliği iptal edilir. */
export async function disablePush(audience = 'staff') {
  const subscription = await currentSubscription();
  if (!subscription) return;
  const request = audience === 'customer' ? customerRequest : apiRequest;
  try {
    await request('/push/subscriptions/remove', { method: 'POST', body: { endpoint: subscription.endpoint } });
  } catch {
    // Sunucuya ulaşılamasa bile tarayıcı tarafında kapatılır; sunucu eski kaydı ilk gönderimde siler.
  }
  await subscription.unsubscribe().catch(() => undefined);
}

export function sendTestPush() {
  return apiRequest('/push/test', { method: 'POST' });
}
