import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { authApi, ROLES } from '../api/auth.js';
import { profileApi } from '../api/profile.js';
import { getTokens, setTokens, clearTokens, onUnauthorized } from '../api/client.js';
import { disablePush } from '../pwa/push.js';

const AuthContext = createContext(null);

const ROLE_NAME_BY_VALUE = Object.fromEntries(Object.entries(ROLES).map(([name, value]) => [value, name]));

export function roleName(role) {
  return ROLE_NAME_BY_VALUE[role] ?? null;
}

export function homePathForRole(role) {
  switch (role) {
    case ROLES.SuperAdmin:
      return '/super-admin';
    case ROLES.Developer:
      return '/developer';
    case ROLES.MobileDeveloper:
      return '/mobile-studio';
    case ROLES.Designer:
      return '/designer';
    case ROLES.RestaurantOwner:
      return '/admin';
    case ROLES.Kitchen:
    case ROLES.Waiter:
      return '/kitchen';
    default:
      return '/';
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  const loadUser = useCallback(async () => {
    const tokens = getTokens();
    if (!tokens?.accessToken) {
      setUser(null);
      setIsLoading(false);
      return;
    }

    try {
      const profile = await profileApi.getMe();
      setUser(profile);
    } catch {
      clearTokens();
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUser();
    return onUnauthorized(() => setUser(null));
  }, [loadUser]);

  const login = useCallback(async (email, password, captchaToken) => {
    const tokens = await authApi.login(email, password, captchaToken);
    // Developer hesabı: şifre doğru ama oturum Google Authenticator kodundan sonra açılır.
    if (tokens?.twoFactorRequired) {
      return { twoFactor: { ticket: tokens.ticket, setupRequired: tokens.setupRequired } };
    }
    setTokens(tokens);
    const profile = await profileApi.getMe();
    setUser(profile);
    return profile;
  }, []);

  /**
   * İki adımlı doğrulamanın ikinci adımı: kod (ya da kurtarma kodu) doğruysa oturum açılır.
   * İlk kurulumda sunucu kurtarma kodlarını bir kez döner; çağıran bunları kullanıcıya gösterir.
   * Oturum, kodlar gösterilene kadar bekletilir (profil hemen yüklenirse sayfa yönlenir).
   */
  const completeTwoFactor = useCallback(async (ticket, code) => {
    const result = await authApi.verifyTwoFactor(ticket, code);
    setTokens(result);
    const finish = async () => {
      const profile = await profileApi.getMe();
      setUser(profile);
      return profile;
    };
    return { recoveryCodes: result.recoveryCodes ?? null, finish };
  }, []);

  // Müşteri üyeliği (QR menü). İşletme hesabı registerBusiness ile açılır.
  const register = useCallback(async (payload, captchaToken) => {
    const tokens = await authApi.register(payload, captchaToken);
    setTokens(tokens);
    const profile = await profileApi.getMe();
    setUser(profile);
    return profile;
  }, []);

  /** Self-servis işletme kaydı: hesap, restoran ve deneme aboneliği tek adımda kurulur. */
  const registerBusiness = useCallback(async (payload, captchaToken) => {
    const tokens = await authApi.registerBusiness(payload, captchaToken);
    setTokens(tokens);
    const profile = await profileApi.getMe();
    setUser(profile);
    return profile;
  }, []);

  const logout = useCallback(async () => {
    const tokens = getTokens();
    // Çıkışta bu cihazın bildirim aboneliği silinir: cihaz başka birine geçerse eski hesabın bildirimleri gelmez.
    await disablePush('staff').catch(() => undefined);
    try {
      if (tokens?.refreshToken) {
        await authApi.logout(tokens.refreshToken);
      }
    } catch {
      // sunucuya ulaşılamasa bile yerel oturumu temizlemeye devam et
    }
    clearTokens();
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({ user, isAuthenticated: Boolean(user), isLoading, login, completeTwoFactor, register, registerBusiness, logout, refresh: loadUser }),
    [user, isLoading, login, completeTwoFactor, register, registerBusiness, logout, loadUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
