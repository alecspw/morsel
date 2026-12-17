import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { loadServerUrl, pb } from './pb';
import type { User } from './types';

type Ctx = { ready: boolean; user: User | null; refresh: () => Promise<void>; logout: () => void };
const C = createContext<Ctx>({ ready: false, user: null, refresh: async () => {}, logout: () => {} });
export const useSession = () => useContext(C);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    let off = () => {};
    (async () => {
      await loadServerUrl();
      // AsyncAuthStore hydrates asynchronously; a no-op save-await lets it settle.
      await new Promise((r) => setTimeout(r, 50));
      if (pb.authStore.isValid) {
        try { await pb.collection('users').authRefresh(); } catch (e) {
          // Only drop the session when the server rejects it, not when it is merely unreachable.
          if ((e as { status?: number }).status === 401 || (e as { status?: number }).status === 403) pb.authStore.clear();
        }
      }
      setUser(pb.authStore.isValid ? (pb.authStore.record as User) : null);
      off = pb.authStore.onChange((_t, rec) => setUser(rec ? ({ ...rec } as User) : null));
      setReady(true);
    })();
    return () => off();
  }, []);

  const refresh = useCallback(async () => {
    if (!pb.authStore.isValid) return;
    const rec = await pb.collection('users').getOne(pb.authStore.record!.id);
    pb.authStore.save(pb.authStore.token, rec);
  }, []);

  return <C.Provider value={{ ready, user, refresh, logout: () => pb.authStore.clear() }}>{children}</C.Provider>;
}
