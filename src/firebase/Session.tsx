import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { getIdToken, onIdTokenChanged, reload, signOut, type User } from 'firebase/auth';
import { services, firebaseServices } from './client';
import { provision, watchOwn, type Account } from './accounts';

export type Session = {
  phase: 'setup' | 'loading' | 'anonymous' | 'verify' | 'name' | 'ready' | 'error';
  user?: User;
  account?: Account;
};
const Context = createContext<Session>({ phase: 'loading' });
export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, set] = useState<Session>({ phase: 'loading' });
  useEffect(() => {
    if (!services) {
      set({ phase: 'setup' });
      return;
    }
    let generation = 0;
    let stop: (() => void) | undefined;
    const unbind = onIdTokenChanged(services.auth, async (user) => {
      const current = ++generation;
      stop?.();
      const alive = () => current === generation;
      const fail = () => {
        if (alive()) set({ phase: 'error', user: user ?? undefined });
      };
      if (!user) {
        set({ phase: 'anonymous' });
        return;
      }
      set({ phase: 'loading', user });
      try {
        const token = await user.getIdTokenResult();
        if (!alive()) return;
        if (token.claims.email_verified !== true) {
          set({ phase: 'verify', user });
          return;
        }
        let creating = false;
        stop = watchOwn(
          user.uid,
          (account, confirmed) => {
            if (!alive()) return;
            if (!confirmed) {
              set({ phase: 'loading', user });
              return;
            }
            if (account) {
              if (account.email !== user.email) {
                fail();
                return;
              }
              set({ phase: 'ready', user, account });
              return;
            }
            if (!user.displayName?.trim()) {
              set({ phase: 'name', user });
              return;
            }
            if (!creating) {
              creating = true;
              void provision(user, user.displayName).catch(fail);
            }
          },
          fail,
        );
      } catch {
        fail();
      }
    });
    return () => {
      generation++;
      stop?.();
      unbind();
    };
  }, []);
  return <Context.Provider value={session}>{children}</Context.Provider>;
}
export const useSession = () => useContext(Context);
export async function refreshSession(user: User) {
  await reload(user);
  await getIdToken(user, true);
}
export async function endSession() {
  await signOut(firebaseServices().auth);
  // Drop the SDK's in-memory document cache before another participant uses this tab.
  window.location.replace('/acceso');
}
