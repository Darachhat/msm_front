import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { csrfToken, tokenStore } from '@/lib/api';
import { auth, idleTimeoutMinutes, loadReference, roleAllows } from '@/lib/backend';

const AuthContext = createContext(null);
const LAST_ACTIVITY_KEY = 'msm_last_activity';
const ACTIVITY_EVENTS = ['mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart', 'pointerdown', 'click'];

const readLastActivity = () => {
  try {
    const v = Number(localStorage.getItem(LAST_ACTIVITY_KEY));
    return Number.isFinite(v) && v > 0 ? v : 0;
  } catch {
    return 0;
  }
};

const writeLastActivity = (ts = Date.now()) => {
  try {
    localStorage.setItem(LAST_ACTIVITY_KEY, String(ts));
  } catch {
    /* ignore */
  }
};

const clearLastActivity = () => {
  try {
    localStorage.removeItem(LAST_ACTIVITY_KEY);
  } catch {
    /* ignore */
  }
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  // A CSRF cookie means a refresh session may exist: try to restore it before showing the login page.
  const [loading, setLoading] = useState(() => !!csrfToken());
  const [idleMinutes, setIdleMinutes] = useState(() => idleTimeoutMinutes());
  const loggingOutRef = useRef(false);

  useEffect(() => {
    const onSettings = (e) => {
      const m = e?.detail?.idleTimeoutMinutes;
      setIdleMinutes(typeof m === 'number' ? m : idleTimeoutMinutes());
    };
    window.addEventListener('msm:app-settings', onSettings);
    return () => window.removeEventListener('msm:app-settings', onSettings);
  }, []);

  const start = useCallback(async (u) => {
    writeLastActivity();
    await loadReference().catch(() => {});
    setUser(u);
    return u;
  }, []);

  const logout = useCallback(async () => {
    if (loggingOutRef.current) return;
    loggingOutRef.current = true;
    clearLastActivity();
    try {
      await auth.logout();
    } catch {
      /* the session is gone either way */
    } finally {
      tokenStore.clear();
      setUser(null);
      loggingOutRef.current = false;
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.removeItem('medstock_token'); // token of the previous API, no longer used
    } catch {
      /* ignore */
    }
    if (!csrfToken()) return;
    const initialTimeoutMs = idleTimeoutMinutes() * 60 * 1000;
    const last = readLastActivity();
    if (initialTimeoutMs > 0 && last && Date.now() - last >= initialTimeoutMs) {
      logout().finally(() => setLoading(false));
      return;
    }
    auth
      .restore()
      .then(start)
      .catch(() => tokenStore.clear())
      .finally(() => setLoading(false));
  }, [start, logout]);

  useEffect(() => {
    const onExpired = () => {
      clearLastActivity();
      setUser(null);
    };
    window.addEventListener('auth:expired', onExpired);
    return () => window.removeEventListener('auth:expired', onExpired);
  }, []);

  // Auto-logout after configured minutes of inactivity (0 = disabled; synced across tabs & backgrounded tabs)
  useEffect(() => {
    if (!user || !idleMinutes || idleMinutes <= 0) return undefined;
    const timeoutMs = idleMinutes * 60 * 1000;
    let lastTouch = Date.now();
    writeLastActivity(lastTouch);

    const checkIdle = () => {
      const latest = Math.max(lastTouch, readLastActivity());
      if (Date.now() - latest >= timeoutMs) {
        logout();
      }
    };

    const onActivity = () => {
      const now = Date.now();
      if (now - lastTouch < 1000) return;
      lastTouch = now;
      writeLastActivity(now);
    };

    const onVisibility = () => {
      if (document.visibilityState === 'visible') checkIdle();
    };

    const onStorage = (e) => {
      if (e.key === LAST_ACTIVITY_KEY && e.newValue === null) {
        tokenStore.clear();
        setUser(null);
      }
    };

    ACTIVITY_EVENTS.forEach((ev) => window.addEventListener(ev, onActivity, { passive: true }));
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('storage', onStorage);
    const interval = window.setInterval(checkIdle, 5000);

    return () => {
      ACTIVITY_EVENTS.forEach((ev) => window.removeEventListener(ev, onActivity));
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('storage', onStorage);
      window.clearInterval(interval);
    };
  }, [user, idleMinutes, logout]);

  const login = useCallback(async (username, password) => start(await auth.login(username, password)), [start]);
  const loginWithTelegramOtp = useCallback(async (phoneNumber, code) => start(await auth.verifyTelegramOtp(phoneNumber, code)), [start]);
  const loginWithTelegramSso = useCallback(async (code, state) => start(await auth.completeTelegramSso(code, state)), [start]);

  const can = useCallback((module, action = 'read') => roleAllows(user?.role, module, action), [user]);

  const value = useMemo(
    () => ({ user, loading, login, loginWithTelegramOtp, loginWithTelegramSso, logout, can, setUser }),
    [user, loading, login, loginWithTelegramOtp, loginWithTelegramSso, logout, can],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
