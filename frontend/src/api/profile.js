import { api } from './client.js';

export const profileApi = {
  /** İki adımlı doğrulama durumu: { available, required, enabled, recoveryCodesLeft } */
  getTwoFactor: () => api.get('/profile/me/two-factor'),
  startTwoFactorSetup: () => api.post('/profile/me/two-factor/setup'),
  /** İlk kodla aç -> { recoveryCodes } */
  enableTwoFactor: (code) => api.post('/profile/me/two-factor/enable', { code }),
  regenerateRecoveryCodes: (code) => api.post('/profile/me/two-factor/recovery-codes', { code }),
  disableTwoFactor: (password, code) => api.post('/profile/me/two-factor/disable', { password, code }),
  getMe: () => api.get('/profile/me'),
  updateMe: (payload) => api.put('/profile/me', payload),
  changePassword: (currentPassword, newPassword) =>
    api.put('/profile/me/password', { currentPassword, newPassword }),
  // Hesabımı sil (KVKK m.11). -> { deleted, message }
  deleteMe: (password) => api.post('/profile/me/delete', { password }),
};
