import { api } from './client.js';
import { customerApi } from './customerClient.js';

export const discountsApi = {
  /** -> { enabled, percent, busyThresholdPercent, occupancyPercent, occupiedTables, totalTables, activeNow } */
  getSettings: (restaurantId) => api.get(`/restaurants/${restaurantId}/discount-settings`),
  updateSettings: (restaurantId, payload) => api.put(`/restaurants/${restaurantId}/discount-settings`, payload),
  /** Masadaki müşteri: bu oturuma uygulanan indirim -> { percent } */
  getMyTable: () => customerApi.get('/discounts/my-table'),
};

/** İndirimli tutar (kuruş); sunucudaki QuietHourDiscount.Apply ile aynı yuvarlama. */
export function applyDiscount(price, percent) {
  if (!percent) return price;
  return price - Math.round((price * percent) / 100);
}
