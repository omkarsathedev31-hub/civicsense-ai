import { createContext, use, useCallback, useEffect, useMemo, useState } from 'react';
import { api, readError, session } from '../lib/api.js';

const AuthContext = createContext(null);
export const useAuth = () => use(AuthContext);
export const homeFor = (user) => ({ CITIZEN: '/citizen', OFFICER: '/officer', ADMIN: '/admin' })[user?.role] ?? '/login';

const PREFS = 'civicsense.display';
const readPrefs = () => { try { return JSON.parse(localStorage.getItem(PREFS)) ?? {}; } catch { return {}; } };

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState(session.token ? 'loading' : 'ready');
  const [error, setError] = useState(null);
  const [expired, setExpired] = useState(false);
  const [prefs, setPrefs] = useState(readPrefs);

  const accept = useCallback((u) => { setUser(u); setPrefs({ largeText: u.largeText, highContrast: u.highContrast }); }, []);

  const load = useCallback(async () => {
    setStatus('loading');
    try {
      accept((await api.get('/auth/me')).data.user);
      setStatus('ready');
    } catch (e) {
      // A server that is down must not log the person out.
      if (e.response?.status === 401) setStatus('ready');
      else { setError(readError(e).message); setStatus('error'); }
    }
  }, [accept]);

  useEffect(() => {
    session.onExpired(() => { session.set(null); setUser(null); setExpired(true); });
    if (session.token) load();
  }, [load]);

  useEffect(() => {
    document.documentElement.classList.toggle('large-text', Boolean(prefs.largeText));
    document.documentElement.classList.toggle('high-contrast', Boolean(prefs.highContrast));
    try { localStorage.setItem(PREFS, JSON.stringify(prefs)); } catch { /* not essential */ }
  }, [prefs]);

  const value = useMemo(() => {
    const enter = async (path, body) => {
      const { data } = await api.post(path, body);
      session.set(data.token);
      setExpired(false);
      accept(data.user);
      return data.user;
    };
    return {
      user, status, error, expired, prefs, reload: load, setUser: accept,
      login: (body) => enter('/auth/login', body), register: (body) => enter('/auth/register', body),
      logout: () => { session.set(null); setUser(null); setExpired(false); },
      /** Applies at once; for a logged-in person it is also saved to the account. */
      async setPreference(change) {
        const before = prefs;
        setPrefs({ ...prefs, ...change });
        if (!user) return;
        try { accept((await api.patch('/auth/me', change)).data.user); } catch (e) { setPrefs(before); throw e; }
      },
    };
  }, [user, status, error, expired, prefs, load, accept]);
  return <AuthContext value={value}>{children}</AuthContext>;
}
