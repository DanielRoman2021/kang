import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';

import { api } from './api';
import { cacheGet, cacheSet } from './offline';

/** O zonă de pe harta festivalului: poziție în procente din hartă și misiunile din ea. */
export type FestivalZone = {
  id: string;
  name_ro: string;
  name_en: string;
  icon: string;
  x: number;
  y: number;
  mission_ids: string[];
};

/** O formă din desenul schematic al hărții (procente din hartă). */
export type FestivalArea = {
  id: string;
  kind: 'rect' | 'ellipse';
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
  border: string | null;
};

export type Festival = {
  id: string;
  name: string;
  center: { lat: number; lng: number };
  radius_m: number;
  map: { aspect: number; areas: FestivalArea[] };
  zones: FestivalZone[];
};

export type MapMode = 'city' | 'festival';

const FESTIVALS_KEY = 'misiuni.cache.festivals.v1';
const CHOICE_KEY = 'misiuni.map.choice.v1';

/** Festivalele de pe server; fără internet, ce s-a salvat data trecută (cu `offline: true`). */
export async function loadFestivals(serverUrl: string): Promise<{ festivals: Festival[]; offline: boolean }> {
  try {
    const res = await api<{ festivals: Festival[] }>(serverUrl, '/api/festivals');
    void cacheSet(FESTIVALS_KEY, res.festivals);
    return { festivals: res.festivals, offline: false };
  } catch {
    return { festivals: (await cacheGet<Festival[]>(FESTIVALS_KEY)) ?? [], offline: true };
  }
}

/** Ultima alegere a omului între oraș și festival (null = nu a ales încă). */
export async function getMapChoice(): Promise<MapMode | null> {
  try {
    const v = await AsyncStorage.getItem(CHOICE_KEY);
    return v === 'city' || v === 'festival' ? v : null;
  } catch {
    return null;
  }
}

export function saveMapChoice(mode: MapMode): void {
  AsyncStorage.setItem(CHOICE_KEY, mode).catch(() => {});
}

/** Distanța în metri între două puncte (formula haversine). */
export function distanceM(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Festivalul în a cărui rază e omul, dacă e în vreunul. Totul se face pe telefon. */
export function festivalAt(festivals: Festival[], pos: { lat: number; lng: number }): Festival | null {
  let best: Festival | null = null;
  let bestD = Infinity;
  for (const f of festivals) {
    const d = distanceM(f.center, pos);
    if (d <= f.radius_m && d < bestD) {
      best = f;
      bestD = d;
    }
  }
  return best;
}

const LOCATION_WAIT_MS = 6000;
const POSITION_KEEP_MS = 10 * 60 * 1000;
let lastPosition: { pos: { lat: number; lng: number }; at: number } | null = null;

function after<T>(ms: number, value: T): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(value), ms));
}

/**
 * Locația, citită o singură dată (păstrată doar în memorie, 10 minute) ca să vedem dacă e în festival.
 * Nu pleacă spre server. Fără permisiune sau fără semnal întoarce null.
 */
export async function readPositionOnce(): Promise<{ lat: number; lng: number } | null> {
  if (lastPosition && Date.now() - lastPosition.at < POSITION_KEEP_MS) return lastPosition.pos;
  try {
    const permission = await Location.requestForegroundPermissionsAsync();
    if (!permission.granted) return null;
    const position =
      (await Promise.race([
        Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
        after(LOCATION_WAIT_MS, null),
      ])) ?? (await Location.getLastKnownPositionAsync());
    if (!position) return null;
    const pos = { lat: position.coords.latitude, lng: position.coords.longitude };
    lastPosition = { pos, at: Date.now() };
    return pos;
  } catch {
    return null;
  }
}
