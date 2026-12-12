import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

import { api, ApiError, defaultServerUrl, type Role, type User } from './api';
import { DICTS, type FestivalAccount, type Lang, type StringKey } from './i18n';

const KEY = 'misiuni.session.v1';

type Stored = { user: User | null; lang: Lang; serverUrl: string; serverUrlManual: boolean };

type Session = Stored & {
  ready: boolean;
  t: (key: StringKey) => string;
  setLang: (lang: Lang) => void;
  setServerUrl: (url: string) => void;
  login: (input: {
    name: string;
    avatar: string;
    fur: string;
    festival_account: FestivalAccount | null;
  }) => Promise<void>;
  setRole: (role: Role) => Promise<boolean>;
  /** Numele standului, pe fața de partener. Întoarce false dacă serverul nu l-a primit. */
  setPartnerName: (name: string) => Promise<boolean>;
  refreshUser: () => Promise<void>;
  /** După o misiune făcută: serverul spune totalul nou. */
  setPoints: (points: number) => void;
  logout: () => void;
};

const Ctx = createContext<Session | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Stored>({
    user: null,
    lang: 'ro',
    serverUrl: defaultServerUrl(),
    serverUrlManual: false,
  });
  const [ready, setReady] = useState(false);

  // Citește sesiunea salvată, apoi împrospătează contul de pe server (dacă răspunde).
  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(KEY);
        if (raw) {
          const saved = JSON.parse(raw) as Partial<Stored>;
          // Adresa scrisă de om se păstrează; cea detectată automat se ia din nou la fiecare pornire,
          // ca schimbarea rețelei (alt IP al laptopului) să nu lase aplicația pe o adresă moartă.
          setState((s) => ({
            ...s,
            ...saved,
            serverUrl: saved.serverUrlManual ? (saved.serverUrl ?? s.serverUrl) : defaultServerUrl(),
            serverUrlManual: saved.serverUrlManual ?? false,
          }));
        }
      } finally {
        setReady(true);
      }
    })();
  }, []);

  useEffect(() => {
    if (ready) AsyncStorage.setItem(KEY, JSON.stringify(state)).catch(() => {});
  }, [state, ready]);

  // La pornire (și la schimbarea serverului): aduce punctele de pe server. Dacă serverul nu mai știe contul
  // (de exemplu baza de date a fost golită), omul e scos din cont, ca să intre din nou.
  const userId = state.user?.id;
  const { serverUrl } = state;
  useEffect(() => {
    if (!ready || !userId) return;
    let cancelled = false;
    api<User>(serverUrl, `/api/users/${userId}`).then(
      (fresh) =>
        !cancelled &&
        setState((s) =>
          s.user?.id === fresh.id
            ? {
                ...s,
                user: {
                  ...s.user,
                  points: fresh.points,
                  partner_name: fresh.partner_name,
                  avatar: fresh.avatar,
                  avatar_config: fresh.avatar_config,
                  avatar_image_url: fresh.avatar_image_url,
                },
              }
            : s,
        ),
      (e) =>
        !cancelled &&
        e instanceof ApiError &&
        e.status === 404 &&
        setState((s) => (s.user?.id === userId ? { ...s, user: null } : s)),
    );
    return () => {
      cancelled = true;
    };
  }, [ready, userId, serverUrl]);

  // Răspunsul serverului se aplică doar dacă omul e încă în același cont;
  // altfel un răspuns întârziat ar anula ieșirea din cont.
  const patchUser = useCallback(
    async (changes: Partial<Pick<User, 'role' | 'lang' | 'partner_name'>>): Promise<boolean> => {
      const { user, serverUrl } = state;
      if (!user) return false;
      setState((s) => (s.user ? { ...s, user: { ...s.user, ...changes } } : s)); // optimist
      try {
        const fresh = await api<User>(serverUrl, `/api/users/${user.id}`, { method: 'PATCH', body: changes });
        // Din răspuns luăm doar ce ține serverul (punctele): rolul și limba le hotărăște telefonul,
        // iar un răspuns mai vechi nu trebuie să calce peste o schimbare mai nouă.
        setState((s) => (s.user?.id === fresh.id ? { ...s, user: { ...s.user, points: fresh.points } } : s));
        return true;
      } catch {
        // Fără server, schimbarea rămâne locală; se trimite la următoarea modificare.
        return false;
      }
    },
    [state],
  );

  // Aduce de pe server ce ține serverul (punctele, numele standului). Stabilă cât timp contul și serverul
  // rămân aceleași, ca să poată sta în lista de dependențe a unui efect fără să-l repornească.
  const refreshUser = useCallback(async () => {
    if (!userId) return;
    try {
      const fresh = await api<User>(serverUrl, `/api/users/${userId}`);
      setState((s) =>
        s.user?.id === fresh.id
          ? {
              ...s,
              user: {
                ...s.user,
                points: fresh.points,
                partner_name: fresh.partner_name,
                avatar: fresh.avatar,
                avatar_config: fresh.avatar_config,
                avatar_image_url: fresh.avatar_image_url,
              },
            }
          : s,
      );
    } catch {
      // fără server rămâne ce era
    }
  }, [userId, serverUrl]);

  const value: Session = {
    ...state,
    ready,
    t: (key) => DICTS[state.lang][key],
    setLang: (lang) => {
      setState((s) => ({ ...s, lang }));
      void patchUser({ lang });
    },
    setServerUrl: (serverUrl) =>
      setState((s) => ({ ...s, serverUrl: serverUrl.trim(), serverUrlManual: true })),
    login: async (input) => {
      const user = await api<User>(state.serverUrl, '/api/auth/login', {
        method: 'POST',
        body: { ...input, lang: state.lang },
      });
      setState((s) => ({ ...s, user }));
    },
    setRole: (role) => patchUser({ role }),
    setPartnerName: (name) => patchUser({ partner_name: name.trim() }),
    refreshUser,
    setPoints: (points) => setState((s) => (s.user ? { ...s, user: { ...s.user, points } } : s)),
    logout: () => setState((s) => ({ ...s, user: null })),
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSession(): Session {
  const s = useContext(Ctx);
  if (!s) throw new Error('useSession must be used inside SessionProvider');
  return s;
}
