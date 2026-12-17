import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import * as api from '../api/client';
import {
  clearLegacyAuthTokens,
  clearStoredEmpresa,
  clearStoredHcDocumento,
} from '../config';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    clearLegacyAuthTokens();
    setLoading(true);
    api
      .fetchMe()
      .then((me) => setUser(me))
      .catch((e) => {
        if (e.response?.status === 401) {
          setUser(null);
        }
      })
      .finally(() => {
        setLoading(false);
        setHydrated(true);
      });
  }, []);

  const logout = useCallback(() => {
    void api.logoutSession();
    clearLegacyAuthTokens();
    clearStoredEmpresa();
    clearStoredHcDocumento();
    setUser(null);
  }, []);

  const login = useCallback(async (username, password) => {
    const data = await api.login(username, password);
    clearStoredEmpresa();
    clearStoredHcDocumento();
    /*
      No marcar sesión solo con el JSON del login: la auth real son cookies.
      Si el navegador no las guarda (Secure en HTTP, CORS/host distinto),
      setUser “falso” → entra al menú → 401 → forceLogout → login otra vez.
    */
    try {
      const me = await api.fetchMe();
      setUser(me);
      return data;
    } catch (e) {
      setUser(null);
      void api.logoutSession();
      const err = new Error(
        'Login OK pero la sesión no quedó en el navegador (cookies). En el cliente: API_PUBLIC_BASE_URL en http://, COOKIE_SECURE=false si hace falta, y CORS_ORIGIN igual a la URL del front.',
      );
      err.cause = e;
      throw err;
    }
  }, []);

  const applyUser = useCallback((me) => {
    setUser(me);
  }, []);

  const refreshMe = useCallback(async () => {
    setLoading(true);
    try {
      const me = await api.fetchMe();
      setUser(me);
      return me;
    } finally {
      setLoading(false);
    }
  }, []);

  const value = useMemo(
    () => ({
      user,
      loading,
      hydrated,
      login,
      logout,
      refreshMe,
      applyUser,
      isAuthenticated: !!user,
    }),
    [user, loading, hydrated, login, logout, refreshMe, applyUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth dentro de AuthProvider');
  return ctx;
}
