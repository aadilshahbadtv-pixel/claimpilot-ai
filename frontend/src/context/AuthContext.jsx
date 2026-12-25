import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, setCsrfToken } from '../services/api';
import { useTheme } from './ThemeContext';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const { setTheme } = useTheme();
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);

  const hydrateSession = useCallback(async () => {
    try {
      const me = await api.getMe();
      setCsrfToken(me.csrf_token);
      setUser(me);
      if (me.theme_preference) {
        setTheme(me.theme_preference);
      }
    } catch {
      setCsrfToken(null);
      setUser(null);
    } finally {
      setChecking(false);
    }
  }, [setTheme]);

  useEffect(() => {
    hydrateSession();
  }, [hydrateSession]);

  const login = useCallback(
    async ({ email, password, remember_me }) => {
      const me = await api.login({ email, password, remember_me });
      setCsrfToken(me.csrf_token);
      setUser(me);
      if (me.theme_preference) setTheme(me.theme_preference);
      return me;
    },
    [setTheme]
  );

  const register = useCallback(async (payload) => {
    const me = await api.register(payload);
    setCsrfToken(me.csrf_token);
    setUser(me);
    return me;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } catch {
      // ignore if already expired
    }
    setCsrfToken(null);
    setUser(null);
  }, []);

  const updateProfile = useCallback(
    async (payload) => {
      const updated = await api.updateProfile(payload);
      setCsrfToken(updated.csrf_token);
      setUser(updated);
      if (updated.theme_preference) setTheme(updated.theme_preference);
      return updated;
    },
    [setTheme]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        checking,
        login,
        register,
        logout,
        updateProfile,
        refreshUser: hydrateSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
