import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

import { api, isMock } from '../api/index.js';
import { TOKEN_KEY, USER_KEY, API_MODE } from '../config.js';

const AuthContext = createContext(null);

function readStored(key) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStored(key, value) {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    /* storage unavailable — session simply won't survive a refresh */
  }
}

/**
 * Provides { user, token, login, logout, can } to the whole app.
 *
 * `can()` implements the role-based authorisation (ADMIN / CONTRACTOR /
 * STAFF) that the gateway enforces server-side with 401 / 403 responses.
 */
export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => readStored(TOKEN_KEY));
  const [user, setUser] = useState(() => {
    const raw = readStored(USER_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  });
  const [booting, setBooting] = useState(true);

  // Nothing to validate when running purely on demo data.
  useEffect(() => {
    if (API_MODE === 'mock') {
      setBooting(false);
      return;
    }

    async function validate() {
      if (!token) {
        setBooting(false);
        return;
      }
      try {
        const profile = await api.auth.me();
        setUser(profile);
        writeStored(USER_KEY, JSON.stringify(profile));
      } catch (err) {
        // 401 = token expired/invalid. Drop it and land on the login page.
        if (err.status === 401 || err.status === 403) {
          setToken(null);
          setUser(null);
          writeStored(TOKEN_KEY, null);
          writeStored(USER_KEY, null);
        }
      } finally {
        setBooting(false);
      }
    }
    validate();
  }, [token]);

  const login = useCallback(async (credentials) => {
    const session = await api.auth.login(credentials);
    setToken(session.token);
    setUser(session);
    writeStored(TOKEN_KEY, session.token);
    writeStored(USER_KEY, JSON.stringify(session));
    return session;
  }, []);

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
    writeStored(TOKEN_KEY, null);
    writeStored(USER_KEY, null);
  }, []);

  /** Role check. ADMIN always passes; otherwise the role list is consulted. */
  const can = useCallback(
    (...roles) => {
      if (!user) return false;
      if (user.role === 'ADMIN') return true;
      return roles.includes(user.role);
    },
    [user]
  );

  const value = useMemo(
    () => ({ token, user, booting, login, logout, can, isMock }),
    [token, user, booting, login, logout, can]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
