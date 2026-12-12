import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, RefreshControl, Text, View } from 'react-native';

import { KangarooAvatar } from '@/components/kangaroo';
import { Body, Button, Card, Label, Pill, Row, Screen, Title } from '@/components/ui';
import { C, R, S } from '@/constants/theme';
import type { Mission } from '@/lib/api';
import { errorKey, missionBadge } from '@/lib/missions';
import { loadMissions, useScanQueue } from '@/lib/offline';
import { useSession } from '@/lib/session';

type Load = { missions: Mission[] | null; failed: boolean; offline: boolean };

export default function Missions() {
  const { t, lang, user, serverUrl, refreshUser } = useSession();
  const router = useRouter();
  const [{ missions, failed, offline }, setLoad] = useState<Load>({ missions: null, failed: false, offline: false });
  const [refreshing, setRefreshing] = useState(false);
  const userId = user?.id;

  const load = useCallback(async () => {
    if (!userId) return;
    try {
      // fără internet: copia păstrată pe telefon, cu o notă mică
      const res = await loadMissions(serverUrl, userId);
      setLoad((s) =>
        res ? { missions: res.missions, failed: false, offline: res.offline } : { ...s, failed: true, offline: false },
      );
    } catch {
      setLoad((s) => ({ ...s, failed: true, offline: false }));
    }
  }, [serverUrl, userId]);

  const { pending, notices, flush, dismissNotice } = useScanQueue(load);

  // Reîncarcă de fiecare dată când ecranul revine în față (de exemplu după o scanare).
  useFocusEffect(
    useCallback(() => {
      void load();
      void refreshUser(); // punctele se pot schimba când se închide un grup
      void flush(); // coduri scanate fără internet
    }, [load, refreshUser, flush]),
  );

  if (!user) return null;

  return (
    <Screen
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          tintColor={C.accent}
          onRefresh={async () => {
            setRefreshing(true);
            await load();
            setRefreshing(false);
          }}
        />
      }>
      <Row style={{ justifyContent: 'space-between' }}>
        <View style={{ flex: 1 }}>
          <Row style={{ gap: 6 }}>
            <KangarooAvatar
              config={user.avatar_config}
              imageUrl={user.avatar_image_url}
              size={24}
              label={user.name}
            />
            <Body style={{ color: C.muted }}>
              {t('hello')}, {user.name}
            </Body>
          </Row>
          <Title>{t('tabMissions')}</Title>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={{ color: C.accent, fontSize: 30, fontWeight: '900' }}>{user.points}</Text>
          <Body style={{ color: C.muted, fontSize: 13 }}>{t('points')}</Body>
        </View>
      </Row>

      <Button title={t('scanCode')} onPress={() => router.push('/scan')} />

      {offline ? (
        <Row>
          <Ionicons name="cloud-offline" size={18} color={C.muted} />
          <Body style={{ color: C.muted, fontSize: 14, flex: 1 }}>{t('offlineNote')}</Body>
        </Row>
      ) : null}
      {failed ? <Body style={{ color: C.danger }}>{t('errorServer')}</Body> : null}

      {notices.map((n) => (
        <Card key={n.id} style={{ borderColor: n.ok ? C.ok : C.danger }}>
          <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
            <Text style={{ color: n.ok ? C.ok : C.danger, fontWeight: '800', flex: 1 }}>
              {n.ok ? `${t('queuedSent')}: ${n.title?.[lang] ?? n.code} +${n.points}` : `${t('queuedRefused')}: ${n.code}`}
            </Text>
            <Pressable accessibilityRole="button" onPress={() => dismissNotice(n.id)} hitSlop={10}>
              <Text style={{ color: C.muted, fontWeight: '700' }}>{t('queuedDismiss')}</Text>
            </Pressable>
          </Row>
          {n.ok ? null : <Body style={{ color: C.muted, fontSize: 14 }}>{t(errorKey(n.error))}</Body>}
        </Card>
      ))}

      {pending.length > 0 ? (
        <Card style={{ borderColor: C.accent2 }}>
          <Label>
            {t('queuedTitle')} ({pending.length})
          </Label>
          {pending.map((p) => (
            <Row key={p.id} style={{ flexWrap: 'nowrap' }}>
              <Ionicons name="time" size={18} color={C.accent2} />
              <Body style={{ flex: 1, fontSize: 15 }}>
                {(p.missionId && missions?.find((m) => m.id === p.missionId)?.title[lang]) || t('queuedItem')} · {p.code}
              </Body>
            </Row>
          ))}
        </Card>
      ) : null}
      {missions?.length === 0 ? <Body style={{ color: C.muted }}>{t('missionsEmpty')}</Body> : null}

      {missions?.map((m) => {
        const badge = missionBadge(m);
        return (
          <Pressable
            key={m.id}
            accessibilityRole="button"
            onPress={() =>
              // misiunea din oraș se face pe hartă, cea cu comentariul pe pagina piesei, nu dintr-o pagină de misiune
              m.proof === 'location'
                ? router.push('/map')
                : m.proof === 'comment'
                  ? router.push('/story')
                  : router.push({ pathname: '/mission/[id]', params: { id: m.id } })
            }
            style={({ pressed }) => [
              {
                backgroundColor: C.card,
                borderRadius: R.md,
                borderWidth: 1,
                borderColor: C.border,
                padding: S.md,
                gap: S.xs,
              },
              (pressed || badge) && { opacity: badge ? 0.65 : 0.8 },
            ]}>
            <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
              <Text style={{ color: C.text, fontSize: 18, fontWeight: '700', flex: 1 }}>{m.title[lang]}</Text>
              <Pill text={`+${m.points}`} />
            </Row>
            {m.partner_name ? <Body style={{ color: C.muted, fontSize: 14 }}>{m.partner_name}</Body> : null}
            {m.extra ? (
              <Body style={{ color: C.muted, fontSize: 14 }}>
                {t('cityProgress').replace('{lit}', String(m.extra.lit)).replace('{total}', String(m.extra.total))}
              </Body>
            ) : null}
            {badge ? (
              <Row>
                {m.done ? <Ionicons name="checkmark-circle" size={18} color={badge.color} /> : null}
                <Text style={{ color: badge.color, fontWeight: '700' }}>{t(badge.key)}</Text>
              </Row>
            ) : null}
          </Pressable>
        );
      })}

    </Screen>
  );
}
