import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, Text } from 'react-native';

import { BackHeader, Body, Button, Card, Input, Label, Pill, Row, Screen } from '@/components/ui';
import { C, S } from '@/constants/theme';
import { api, errorCode, type Group, type Mission } from '@/lib/api';
import type { StringKey } from '@/lib/i18n';
import { errorKey } from '@/lib/missions';
import { useSession } from '@/lib/session';

export default function GroupNew() {
  const { missionId } = useLocalSearchParams<{ missionId?: string }>();
  const { t, lang, user, serverUrl } = useSession();
  const router = useRouter();
  const [missions, setMissions] = useState<Mission[] | null>(null);
  const [groups, setGroups] = useState<Group[]>([]);
  const [selected, setSelected] = useState<string | null>(missionId ?? null);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<StringKey | null>(null);
  const userId = user?.id;

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    Promise.all([
      api<Mission[]>(serverUrl, `/api/missions?user_id=${userId}`),
      api<Group[]>(serverUrl, `/api/groups?user_id=${userId}`),
    ]).then(
      ([list, mine]) => {
        if (cancelled) return;
        const available = list.filter((mission) => !mission.done && mission.state === 'open');
        setMissions(available);
        setGroups(mine);
        if (!missionId && available.length > 0) {
          setSelected((current) => current ?? available[0].id);
        }
      },
      () => !cancelled && setError('errorServer'),
    );
    return () => {
      cancelled = true;
    };
  }, [serverUrl, userId, missionId]);

  const mission = useMemo(
    () => missions?.find((item) => item.id === selected) ?? null,
    [missions, selected],
  );
  const existing = useMemo(
    () => groups.find((group) => group.mission.id === selected && group.status === 'open') ?? null,
    [groups, selected],
  );

  async function create() {
    if (!userId || !selected) {
      setError('groupPickFirst');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const group = await api<Group>(serverUrl, '/api/groups', {
        method: 'POST',
        body: {
          user_id: userId,
          mission_id: selected,
          name: name.trim() || `${t('groupDefaultPrefix')} ${user?.name ?? ''}`.trim(),
        },
      });
      router.replace({ pathname: '/group/[id]', params: { id: group.id } });
    } catch (e) {
      setError(errorKey(errorCode(e)));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <BackHeader title={t('groupNewTitle')} label={t('back')} onBack={() => router.back()} />
      {error ? <Body style={{ color: C.danger }}>{t(error)}</Body> : null}
      {!missions ? (
        <ActivityIndicator color={C.accent} />
      ) : (
        <>
          <Card>
            <Label>{t('groupPickMission')}</Label>
            {missions.length === 0 ? <Body style={{ color: C.muted }}>{t('missionsEmpty')}</Body> : null}
            {missions.map((item) => {
              const active = item.id === selected;
              return (
                <Pressable
                  key={item.id}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  onPress={() => setSelected(item.id)}
                  style={({ pressed }) => [
                    {
                      borderRadius: 12,
                      borderWidth: 1,
                      borderColor: active ? C.accent : C.border,
                      backgroundColor: active ? C.cardHi : 'transparent',
                      padding: S.sm,
                      gap: 2,
                    },
                    pressed && { opacity: 0.7 },
                  ]}>
                  <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
                    <Text style={{ color: C.text, fontWeight: '700', flex: 1 }} numberOfLines={1}>
                      {item.title[lang]}
                    </Text>
                    <Pill text={`+${item.points}`} />
                  </Row>
                  <Body style={{ color: C.muted, fontSize: 12 }}>
                    {item.partner_name ?? t('groupMission')}
                  </Body>
                </Pressable>
              );
            })}
          </Card>

          <Card>
            <Label>{t('groupName')}</Label>
            <Input
              value={name}
              onChangeText={setName}
              placeholder={`${t('groupDefaultPrefix')} ${user?.name ?? ''}`.trim()}
              maxLength={40}
            />
            <Label>{t('groupBonusPercent')}</Label>
            {mission ? (
              <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
                <Text style={{ color: C.text, fontSize: 18, fontWeight: '800' }}>
                  {mission.group_bonus_percent}%
                </Text>
                <Text style={{ color: C.accent, fontSize: 22, fontWeight: '900' }}>
                  +{mission.group_bonus_points} {t('points')}
                </Text>
              </Row>
            ) : null}
            <Body style={{ color: C.muted, fontSize: 13 }}>{t('groupBonusPercentHint')}</Body>
          </Card>

          {existing ? (
            <Card style={{ borderColor: C.accent }}>
              <Body>{t('groupExisting')}</Body>
              <Button
                kind="secondary"
                title={t('groupOpenExisting')}
                onPress={() => router.replace({ pathname: '/group/[id]', params: { id: existing.id } })}
              />
            </Card>
          ) : (
            <Button
              title={busy ? t('groupCreating') : t('groupCreate')}
              loading={busy}
              disabled={!mission || busy}
              onPress={() => void create()}
            />
          )}
        </>
      )}
    </Screen>
  );
}
