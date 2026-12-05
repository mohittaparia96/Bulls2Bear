'use client';
import { createContext, useCallback, useContext, useEffect, useState } from 'react';

export type MeUser = { name: string; email: string; role: string };
export type Me = { ready: boolean; user: MeUser | null; owned: Set<string>; done: Set<string>; reload: () => void };

const EMPTY: Omit<Me, 'reload'> = { ready: false, user: null, owned: new Set(), done: new Set() };
const Ctx = createContext<Me>({ ...EMPTY, reload: () => {} });

const hinted = () => typeof document !== 'undefined' && /(?:^|;\s*)b2b_in=/.test(document.cookie);

/**
 * Pages are cached and the same for every visitor. This fills in the personal parts (name, owned courses,
 * progress) in the browser. Visitors who are not logged in never call the server.
 */
export function MeProvider({ children }: { children: React.ReactNode }) {
  const [me, setMe] = useState(EMPTY);
  const load = useCallback(() => {
    if (!hinted()) { setMe({ ...EMPTY, ready: true }); return; }
    fetch('/api/me', { cache: 'no-store', credentials: 'same-origin' })
      .then((r) => r.json())
      .then((d) => {
        if (!d.user) document.cookie = 'b2b_in=; Max-Age=0; path=/';
        setMe({ ready: true, user: d.user, owned: new Set(d.owned ?? []), done: new Set(d.done ?? []) });
      })
      .catch(() => setMe({ ...EMPTY, ready: true }));
  }, []);
  useEffect(() => { load(); }, [load]);
  return <Ctx.Provider value={{ ...me, reload: load }}>{children}</Ctx.Provider>;
}

export const useMe = () => useContext(Ctx);
