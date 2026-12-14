import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import authApi from '../api/auth.api';
import {
  setPasswordChangeRequiredHandler,
  setTokenProvider,
  setUnauthorizedHandler,
} from '../api/axiosClient';

/**
 * Auth session context (FE-01).
 *
 * Owns the only copy of the session: the access token lives in sessionStorage
 * (survives a reload, dies with the tab) and the AuthUser is cached beside it so
 * the shell can paint before `GET /auth/me` re-validates on mount.
 */
export const AUTH_TOKEN_KEY = 'cw0.auth.token';
export const AUTH_USER_KEY = 'cw0.auth.user';

const AuthContext = createContext(null);

function readStoredUser() {
  try {
    const raw = sessionStorage.getItem(AUTH_USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => sessionStorage.getItem(AUTH_TOKEN_KEY));
  const [user, setUser] = useState(readStoredUser);
  const [initialising, setInitialising] = useState(
    () => Boolean(sessionStorage.getItem(AUTH_TOKEN_KEY))
  );

  const tokenRef = useRef(token);
  useEffect(() => {
    tokenRef.current = token;
  }, [token]);

  const persist = useCallback((nextToken, nextUser) => {
    if (nextToken) sessionStorage.setItem(AUTH_TOKEN_KEY, nextToken);
    else sessionStorage.removeItem(AUTH_TOKEN_KEY);

    if (nextUser) sessionStorage.setItem(AUTH_USER_KEY, JSON.stringify(nextUser));
    else sessionStorage.removeItem(AUTH_USER_KEY);

    setToken(nextToken ?? null);
    setUser(nextUser ?? null);
  }, []);

  const clearSession = useCallback(() => {
    persist(null, null);
  }, [persist]);

  const markPasswordChangeRequired = useCallback(() => {
    setUser((current) => {
      if (!current || current.mustChangePassword) return current;
      const next = { ...current, mustChangePassword: true };
      sessionStorage.setItem(AUTH_USER_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  // Wire axios extension points for the lifetime of the provider.
  useEffect(() => {
    setTokenProvider(() => tokenRef.current);
    setUnauthorizedHandler(clearSession);
    setPasswordChangeRequiredHandler(markPasswordChangeRequired);

    return () => {
      setTokenProvider(null);
      setUnauthorizedHandler(null);
      setPasswordChangeRequiredHandler(null);
    };
  }, [clearSession, markPasswordChangeRequired]);

  // Re-validate a persisted session once on mount (AC-6).
  useEffect(() => {
    let active = true;
    const storedToken = sessionStorage.getItem(AUTH_TOKEN_KEY);

    if (!storedToken) {
      setInitialising(false);
      return undefined;
    }

    setInitialising(true);
    authApi
      .getMe()
      .then((me) => {
        if (active) persist(storedToken, me);
      })
      .catch(() => {
        if (active) clearSession();
      })
      .finally(() => {
        if (active) setInitialising(false);
      });

    return () => {
      active = false;
    };
  }, [persist, clearSession]);

  const login = useCallback(
    async (credentials) => {
      const result = await authApi.login(credentials);
      persist(result.accessToken, result.user);
      return result.user;
    },
    [persist]
  );

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      // The token may already be expired or revoked; clearing locally is enough.
    }
    clearSession();
  }, [clearSession]);

  const refreshUser = useCallback(async () => {
    const me = await authApi.getMe();
    persist(sessionStorage.getItem(AUTH_TOKEN_KEY), me);
    return me;
  }, [persist]);

  const changePassword = useCallback(
    async (passwords) => {
      const result = await authApi.changePassword(passwords);
      persist(result.accessToken, result.user);
      return result.user;
    },
    [persist]
  );

  const updateProfile = useCallback(
    async (fields) => {
      const updated = await authApi.updateProfile(fields);
      persist(sessionStorage.getItem(AUTH_TOKEN_KEY), updated);
      return updated;
    },
    [persist]
  );

  const value = useMemo(
    () => ({
      user,
      token,
      role: user?.role ?? null,
      mustChangePassword: Boolean(user?.mustChangePassword),
      initialising,
      login,
      logout,
      refreshUser,
      changePassword,
      updateProfile,
    }),
    [user, token, initialising, login, logout, refreshUser, changePassword, updateProfile]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside an AuthProvider.');
  }
  return context;
}

export default AuthContext;
