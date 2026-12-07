import { PaymentStatus } from '../../api/enums.js';

// Aynı masada her telefon kendi adını ve verdiği siparişleri hatırlar. Bilgi yalnızca bu
// cihazda, masa oturumu boyunca tutulur; masa kapanınca yeni oturum yeni anahtar demektir.
const guestKey = (tableSessionId) => `sukran_guest_${tableSessionId}`;

export function readGuest(tableSessionId) {
  if (!tableSessionId) return { name: '', orderIds: [] };
  try {
    const parsed = JSON.parse(localStorage.getItem(guestKey(tableSessionId)) ?? '{}');
    return { name: typeof parsed.name === 'string' ? parsed.name : '', orderIds: Array.isArray(parsed.orderIds) ? parsed.orderIds : [] };
  } catch {
    return { name: '', orderIds: [] };
  }
}

function writeGuest(tableSessionId, guest) {
  if (!tableSessionId) return;
  try {
    localStorage.setItem(guestKey(tableSessionId), JSON.stringify(guest));
  } catch {
    // Gizli sekmede depolama kapalı olabilir; bölüşme yine çalışır, yalnızca "benimkiler" boş kalır.
  }
}

export function saveGuestName(tableSessionId, name) {
  writeGuest(tableSessionId, { ...readGuest(tableSessionId), name: name.slice(0, 60) });
}

export function rememberOrder(tableSessionId, orderId) {
  if (!orderId) return;
  const guest = readGuest(tableSessionId);
  if (!guest.orderIds.includes(orderId)) writeGuest(tableSessionId, { ...guest, orderIds: [...guest.orderIds, orderId] });
}

/** Bu telefondan verilen siparişlerin kalem numaraları. */
export function myOrderItemIds(orders, tableSessionId) {
  const mine = new Set(readGuest(tableSessionId).orderIds);
  return new Set(orders.filter((order) => mine.has(order.id)).flatMap((order) => (order.items ?? []).map((item) => item.orderItemId)));
}

/** Kişi başı pay: kuruş yukarı yuvarlanır, kalan tutarı asla aşmaz. */
export function equalShare(remaining, people) {
  if (remaining <= 0 || people < 1) return 0;
  return Math.min(remaining, Math.ceil(remaining / people));
}

export const isUnpaid = (item) => item.paymentStatus === PaymentStatus.Unpaid;

/**
 * Hesabın bir kısmı tutar olarak (eşit bölüşerek) ödendiyse ödenmemiş kalemlerin toplamı
 * kalan tutarı aşar; o andan sonra ürün seçerek ödeme fazla tahsilat olacağından kapatılır.
 */
export function itemModesAvailable(bill) {
  const unpaidTotal = bill.items.filter(isUnpaid).reduce((sum, item) => sum + item.price, 0);
  const processing = bill.items.filter((item) => item.paymentStatus === PaymentStatus.Processing).reduce((sum, item) => sum + item.price, 0);
  return unpaidTotal <= bill.remainingAmount - processing;
}
