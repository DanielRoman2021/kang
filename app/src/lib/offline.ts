/**
 * Fără internet: ce se păstrează pe telefon și coada de coduri.
 *
 * - `cacheGet`/`cacheSet`: lista de misiuni și festivalele, ca aplicația să arate ceva și fără server.
 * - Coada: o scanare sau o misiune care nu a ajuns la server (eroare de rețea, timp depășit sau 5xx;
 *   NU un refuz al serverului) se pune într-o coadă păstrată pe telefon și se trimite mai târziu.
 *   Trimiterea se poate repeta fără grijă: „already_done” (409) înseamnă că a ajuns deja, deci e succes.
 *   Un refuz clar (cod greșit, misiune încheiată) scoate elementul din coadă și îi spune omului de ce.
 * - Nu folosim NetInfo: „fără internet” se vede din cererea care a eșuat.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useMemo, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { api, ApiError, errorCode, type CompletionResult, type Mission } from './api';
import type { Lang } from './i18n';
import { useSession } from './session';

// ---------- Păstrarea datelor ----------

export async function cacheSet(key: string, value: unknown): Promise<void> {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
  } catch {
    // fără loc pe telefon: rămânem fără copie
  }
}

export async function cacheGet<T>(key: string): Promise<T | null> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

/** Cererea n-a ajuns la server sau serverul e picat: de încercat din nou mai târziu. */
export function isNetworkFailure(e: unknown): boolean {
  if (!(e instanceof ApiError)) return true; // fără răspuns: rețea, timp depășit
  return e.status >= 500;
}

/** Misiunile omului: de pe server, iar fără server, copia păstrată (cu `offline: true`). Null dacă nu avem nimic. */
export async function loadMissions(
  serverUrl: string,
  userId: string,
): Promise<{ missions: Mission[]; offline: boolean } | null> {
  const key = `misiuni.cache.missions.${userId}`;
  try {
    const missions = await api<Mission[]>(serverUrl, `/api/missions?user_id=${userId}`);
    void cacheSet(key, missions);
    return { missions, offline: false };
  } catch (e) {
    if (!isNetworkFailure(e)) throw e;
    const saved = await cacheGet<Mission[]>(key);
    return saved ? { missions: saved, offline: true } : null;
  }
}

// ---------- Coada de coduri ----------

const QUEUE_KEY = 'misiuni.queue.v1';
const FLUSH_EVERY_MS = 15000;

export type QueuedScan = {
  id: string;
  userId: string;
  /** Cu id: misiunea e cunoscută (ruta „complete”). Fără: serverul o găsește după cod („scan”). */
  missionId: string | null;
  code: string;
  at: string;
};

/** Ce s-a întâmplat cu un element din coadă după ce a ajuns (sau n-a fost primit) la server. */
export type QueueNotice = {
  id: string;
  ok: boolean;
  /** Codul de refuz al serverului (la `ok: false`). */
  error: string;
  code: string;
  title: Record<Lang, string> | null;
  points: number;
};

let items: QueuedScan[] = [];
let notices: QueueNotice[] = [];
let loading: Promise<void> | null = null;
let flushing = false;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

function persist() {
  AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(items)).catch(() => {});
}

function ensureLoaded(): Promise<void> {
  loading ??= (async () => {
    const saved = await cacheGet<QueuedScan[]>(QUEUE_KEY);
    if (saved?.length) {
      // ce s-a pus în coadă cât timp citeam rămâne, la coadă
      const known = new Set(items.map((i) => i.id));
      items = [...saved.filter((i) => !known.has(i.id)), ...items];
      emit();
    }
  })();
  return loading;
}

function noteResult(n: QueueNotice) {
  notices = [...notices, n];
  emit();
}

export function dismissNotice(id: string) {
  notices = notices.filter((n) => n.id !== id);
  emit();
}

function removeItem(id: string) {
  items = items.filter((i) => i.id !== id);
  persist();
  emit();
}

function send(serverUrl: string, it: QueuedScan): Promise<CompletionResult> {
  return it.missionId
    ? api<CompletionResult>(serverUrl, `/api/missions/${it.missionId}/complete`, {
        method: 'POST',
        body: { user_id: it.userId, proof: { code: it.code } },
      })
    : api<CompletionResult>(serverUrl, '/api/scan', { method: 'POST', body: { user_id: it.userId, code: it.code } });
}

export type SubmitOutcome = { kind: 'done'; result: CompletionResult } | { kind: 'queued' };

/**
 * Trimite un cod (cu `missionId` dacă misiunea e știută). Dacă serverul nu poate fi atins, codul intră în coadă
 * și întoarce `{ kind: 'queued' }`. Un refuz al serverului ridică `ApiError` (vezi `errorCode`), ca până acum.
 * Pentru ecranul unei misiuni: `submitCode(serverUrl, user.id, code, mission.id)` în locul lui `api(...complete)`.
 */
export async function submitCode(
  serverUrl: string,
  userId: string,
  code: string,
  missionId?: string | null,
): Promise<SubmitOutcome> {
  const it: QueuedScan = {
    id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`,
    userId,
    missionId: missionId ?? null,
    code,
    at: new Date().toISOString(),
  };
  try {
    return { kind: 'done', result: await send(serverUrl, it) };
  } catch (e) {
    if (!isNetworkFailure(e)) throw e;
    await ensureLoaded();
    const dup = items.some((i) => i.userId === userId && i.missionId === it.missionId && i.code === code);
    if (!dup) {
      items = [...items, it];
      persist();
      emit();
    }
    return { kind: 'queued' };
  }
}

/** Trimite ce așteaptă în coadă. Se oprește la prima eroare de rețea. Întoarce câte au ajuns. */
export async function flushQueue(serverUrl: string, userId: string): Promise<number> {
  if (flushing) return 0;
  flushing = true;
  let sent = 0;
  try {
    await ensureLoaded();
    for (const it of items.filter((i) => i.userId === userId)) {
      try {
        const res = await send(serverUrl, it);
        removeItem(it.id);
        sent += 1;
        noteResult({ id: it.id, ok: true, error: '', code: it.code, title: res.mission.title, points: res.points_awarded });
      } catch (e) {
        if (isNetworkFailure(e)) break; // încă fără server: restul așteaptă
        const error = errorCode(e);
        removeItem(it.id);
        if (error === 'already_done') {
          sent += 1; // ajunsese deja: pentru noi e tot succes, fără punctele de a doua oară
        } else {
          noteResult({ id: it.id, ok: false, error, code: it.code, title: null, points: 0 });
        }
      }
    }
  } finally {
    flushing = false;
  }
  return sent;
}

/**
 * Coada pentru un ecran: ce așteaptă, ce s-a întâmplat cu cele trimise, și trimiterea însăși.
 * Trimite singură când aplicația revine în față și, cât timp sunt elemente în coadă, la fiecare 15 secunde.
 * Ecranul apelează `flush()` și când primește focusul. `onSent` rulează după ce măcar un element a ajuns.
 */
export function useScanQueue(onSent?: () => void) {
  const { serverUrl, user, refreshUser } = useSession();
  const userId = user?.id;
  const all = useSyncExternalStore(subscribe, () => items);
  const noticeList = useSyncExternalStore(subscribe, () => notices);
  const pending = useMemo(() => all.filter((i) => i.userId === userId), [all, userId]);

  const flush = useCallback(async () => {
    if (!userId) return;
    const sent = await flushQueue(serverUrl, userId);
    if (sent > 0) {
      void refreshUser();
      onSent?.();
    }
  }, [serverUrl, userId, refreshUser, onSent]);

  useEffect(() => {
    void ensureLoaded();
  }, []);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void flush();
    });
    return () => sub.remove();
  }, [flush]);

  const waiting = pending.length > 0;
  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(() => void flush(), FLUSH_EVERY_MS);
    return () => clearInterval(timer);
  }, [waiting, flush]);

  return { pending, notices: noticeList, flush, dismissNotice };
}
