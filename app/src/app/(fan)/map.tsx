import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';

import { CityScreen } from '@/components/city-screen';
import { FestivalMap, type ZoneCount } from '@/components/festival-map';
import { Body, Card, Chip, Label, Pill, Row, Screen, Title } from '@/components/ui';
import { C, R, S } from '@/constants/theme';
import type { Mission } from '@/lib/api';
import {
  festivalAt,
  getMapChoice,
  loadFestivals,
  readPositionOnce,
  saveMapChoice,
  type Festival,
  type MapMode,
} from '@/lib/festival';
import { loadMissions, useScanQueue } from '@/lib/offline';
import { useSession } from '@/lib/session';

/**
 * Fila „Hartă”: harta orașului sau harta festivalului.
 * Locația se citește o dată și se compară pe telefon cu festivalele salvate (merge și fără internet);
 * nu se trimite serverului. Cele două butoane de jos aleg manual (demo fără GPS) și alegerea se ține minte.
 */
export default function MapScreen() {
  const { t, serverUrl, user } = useSession();
  const [festivals, setFestivals] = useState<Festival[] | null>(null);
  const [offline, setOffline] = useState(false);
  const [choice, setChoice] = useState<MapMode | null | undefined>(undefined); // undefined = încă nu am citit
  const [here, setHere] = useState<Festival | null | undefined>(undefined); // undefined = încă caut
  const [missions, setMissions] = useState<Mission[]>([]);
  const userId = user?.id;

  const reloadMissions = useCallback(async () => {
    if (!userId) return;
    try {
      const res = await loadMissions(serverUrl, userId);
      if (res) setMissions(res.missions);
    } catch {
      // refuz neașteptat: rămâne lista veche
    }
  }, [serverUrl, userId]);
  const queue = useScanQueue(reloadMissions);
  const { flush } = queue;

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      (async () => {
        const [saved, fs] = await Promise.all([getMapChoice(), loadFestivals(serverUrl)]);
        if (cancelled) return;
        setChoice(saved);
        setFestivals(fs.festivals);
        setOffline(fs.offline);
        void flush();
        void reloadMissions();
        const pos = fs.festivals.length ? await readPositionOnce() : null;
        if (!cancelled) setHere(pos ? festivalAt(fs.festivals, pos) : null);
      })();
      return () => {
        cancelled = true;
      };
    }, [serverUrl, flush, reloadMissions]),
  );

  function pick(mode: MapMode) {
    setChoice(mode);
    saveMapChoice(mode);
  }

  // Alegerea omului bate detectarea; fără alegere, hotărăște locația.
  const waiting = choice === undefined || (choice === null && here === undefined && (festivals?.length ?? 0) > 0);
  const mode: MapMode = choice ?? (here ? 'festival' : 'city');
  const festival = (mode === 'festival' ? (here ?? festivals?.[0]) : null) ?? null;

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <View style={{ flex: 1 }}>
        {festivals === null || waiting ? (
          <Screen scroll={false}>
            <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: S.sm }}>
              <ActivityIndicator color={C.accent} />
              <Body style={{ color: C.muted }}>{t('festivalDetecting')}</Body>
            </View>
          </Screen>
        ) : mode === 'city' ? (
          <View style={{ flex: 1 }}>
            {here ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => pick('festival')}
                style={{ backgroundColor: C.cardHi, padding: S.sm, paddingHorizontal: S.md }}>
                <Text style={{ color: C.accent, fontWeight: '700', textAlign: 'center' }}>
                  {t('festivalHere').replace('{name}', here.name)}
                </Text>
              </Pressable>
            ) : null}
            <CityScreen />
          </View>
        ) : (
          <FestivalView festival={festival} offline={offline} missions={missions} queue={queue} />
        )}
      </View>

      <Row
        style={{
          justifyContent: 'center',
          gap: S.sm,
          padding: S.sm,
          borderTopWidth: 1,
          borderTopColor: C.border,
          backgroundColor: C.bg,
        }}>
        <Chip label={t('modeCity')} selected={mode === 'city'} onPress={() => pick('city')} />
        <Chip label={t('modeFestival')} selected={mode === 'festival'} onPress={() => pick('festival')} />
      </Row>
    </View>
  );
}

function FestivalView({
  festival,
  offline,
  missions,
  queue,
}: {
  festival: Festival | null;
  offline: boolean;
  missions: Mission[];
  queue: ReturnType<typeof useScanQueue>;
}) {
  const { t, lang, user } = useSession();
  const router = useRouter();
  const [selected, setSelected] = useState<string | null>(null);

  const byId = useMemo(() => new Map(missions.map((m) => [m.id, m])), [missions]);
  const pendingIds = useMemo(() => new Set(queue.pending.map((p) => p.missionId)), [queue.pending]);
  const isDone = useCallback((m: Mission) => m.done || pendingIds.has(m.id), [pendingIds]);

  const counts = useMemo(() => {
    const out: Record<string, ZoneCount> = {};
    for (const z of festival?.zones ?? []) {
      const list = z.mission_ids.map((id) => byId.get(id)).filter((m): m is Mission => !!m);
      out[z.id] = { total: list.length, done: list.filter(isDone).length };
    }
    return out;
  }, [festival, byId, isDone]);

  if (!festival || !user) {
    return (
      <Screen scroll={false}>
        <Title>{t('modeFestival')}</Title>
        <Body style={{ color: C.muted }}>{t('festivalNone')}</Body>
      </Screen>
    );
  }

  const zone = festival.zones.find((z) => z.id === selected) ?? null;
  const zoneMissions = zone ? zone.mission_ids.map((id) => byId.get(id)).filter((m): m is Mission => !!m) : [];

  function open(m: Mission) {
    if (offline) {
      // mission/[id] cere serverul; fără el, scanarea merge și intră în coadă
      router.push({ pathname: '/scan', params: { missionId: m.id, title: m.title[lang] } });
    } else {
      router.push({ pathname: '/mission/[id]', params: { id: m.id } });
    }
  }

  return (
    <Screen>
      <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
        <View style={{ flex: 1 }}>
          <Title>{festival.name}</Title>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={{ color: C.accent, fontSize: 24, fontWeight: '900' }}>{user.points}</Text>
          <Body style={{ color: C.muted, fontSize: 12 }}>{t('points')}</Body>
        </View>
      </Row>

      {offline ? (
        <Row>
          <Ionicons name="cloud-offline" size={18} color={C.muted} />
          <Body style={{ color: C.muted, fontSize: 14, flex: 1 }}>{t('offlineNote')}</Body>
        </Row>
      ) : null}
      {queue.pending.length > 0 ? (
        <Body style={{ color: C.accent2, fontSize: 14 }}>
          {t('queuedTitle')}: {queue.pending.length}
        </Body>
      ) : null}

      <FestivalMap festival={festival} lang={lang} counts={counts} selected={selected} onSelect={setSelected} />

      {zone ? (
        <Card>
          <Label>{lang === 'ro' ? zone.name_ro : zone.name_en}</Label>
          {zoneMissions.length === 0 ? <Body style={{ color: C.muted }}>{t('zoneEmpty')}</Body> : null}
          {zoneMissions.map((m) => {
            const done = isDone(m);
            return (
              <Pressable
                key={m.id}
                accessibilityRole="button"
                onPress={() => open(m)}
                style={({ pressed }) => ({
                  backgroundColor: C.cardHi,
                  borderRadius: R.sm,
                  padding: S.md,
                  gap: S.xs,
                  opacity: pressed || done ? 0.7 : 1,
                })}>
                <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
                  <Text style={{ color: C.text, fontSize: 16, fontWeight: '700', flex: 1 }}>{m.title[lang]}</Text>
                  <Pill text={`+${m.points}`} />
                </Row>
                {m.partner_name ? <Body style={{ color: C.muted, fontSize: 13 }}>{m.partner_name}</Body> : null}
                {done ? (
                  <Row>
                    <Ionicons name="checkmark-circle" size={16} color={m.done ? C.ok : C.accent2} />
                    <Text style={{ color: m.done ? C.ok : C.accent2, fontWeight: '700' }}>
                      {m.done ? t('done') : t('queuedItem')}
                    </Text>
                  </Row>
                ) : null}
              </Pressable>
            );
          })}
          {zoneMissions.length > 0 ? (
            <Body style={{ color: C.muted, fontSize: 13 }}>
              {t('zoneProgress')
                .replace('{done}', String(counts[zone.id]?.done ?? 0))
                .replace('{total}', String(counts[zone.id]?.total ?? 0))}
            </Body>
          ) : null}
        </Card>
      ) : null}

      <Body style={{ color: C.muted, fontSize: 13 }}>{t('festivalLocNote')}</Body>
    </Screen>
  );
}
