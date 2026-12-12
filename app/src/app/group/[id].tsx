import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Share, Text, View } from 'react-native';

import { KangarooAvatar } from '@/components/kangaroo';
import {
  BackHeader,
  Body,
  Button,
  Card,
  Label,
  Pill,
  Progress,
  Row,
  Screen,
  SmallButton,
} from '@/components/ui';
import { C } from '@/constants/theme';
import { api, errorCode, type Group, type SocialOverview } from '@/lib/api';
import { confirmAction } from '@/lib/confirm';
import { errorKey } from '@/lib/missions';
import { useSession } from '@/lib/session';

type Load = { group: Group | null; social: SocialOverview | null; error: string | null };

export default function GroupDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, lang, user, serverUrl, refreshUser } = useSession();
  const router = useRouter();
  const [{ group, social, error }, setLoad] = useState<Load>({
    group: null,
    social: null,
    error: null,
  });
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState<{ text: string; error?: boolean } | null>(null);
  const userId = user?.id;

  const load = useCallback(async () => {
    if (!userId) return;
    try {
      const fresh = await api<Group>(serverUrl, `/api/groups/${id}?user_id=${userId}`);
      let overview: SocialOverview | null = null;
      if (fresh.owner_id === userId && fresh.status === 'open') {
        overview = await api<SocialOverview>(serverUrl, `/api/social/overview?user_id=${userId}`);
      }
      setLoad({ group: fresh, social: overview, error: null });
      void refreshUser(); // bonusul se vede în punctele din profil
    } catch (e) {
      setLoad((s) => ({ ...s, error: errorCode(e) }));
    }
  }, [serverUrl, id, userId, refreshUser]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  async function invite(friendId: string) {
    if (!group || !userId) return;
    setBusy(`invite-${friendId}`);
    setNote(null);
    try {
      await api<Group>(serverUrl, `/api/groups/${group.id}/invite`, {
        method: 'POST',
        body: { user_id: userId, friend_id: friendId },
      });
      setNote({ text: t('groupInvited') });
      await load();
    } catch (e) {
      setNote({ text: t(errorKey(errorCode(e))), error: true });
    } finally {
      setBusy(null);
    }
  }

  async function leaveGroup() {
    if (!group || !userId) return;
    setBusy('leave');
    setNote(null);
    try {
      await api(serverUrl, `/api/groups/${group.id}/leave`, {
        method: 'POST',
        body: { user_id: userId },
      });
      router.back();
    } catch (e) {
      setNote({ text: t(errorKey(errorCode(e))), error: true });
    } finally {
      setBusy(null);
    }
  }

  async function closeGroup() {
    if (!group || !userId) return;
    setBusy('close');
    setNote(null);
    try {
      await api(serverUrl, `/api/groups/${group.id}?user_id=${userId}`, { method: 'DELETE' });
      router.back();
    } catch (e) {
      setNote({ text: t(errorKey(errorCode(e))), error: true });
    } finally {
      setBusy(null);
    }
  }

  if (!user) return null;

  const mine = group?.members.find((member) => member.id === user.id);
  const isOwner = group?.owner_id === user.id;
  const friendsToAdd =
    social && group
      ? social.friends.filter((friend) => !group.members.some((member) => member.id === friend.id))
      : [];

  return (
    <Screen>
      <BackHeader title={t('groupDetailTitle')} label={t('back')} onBack={() => router.back()} />
      {error ? (
        <Body style={{ color: C.danger }}>{t(error === 'unknown' ? 'errorServer' : errorKey(error))}</Body>
      ) : null}
      {note ? <Body style={{ color: note.error ? C.danger : C.ok }}>{note.text}</Body> : null}

      {group ? (
        <>
          <Card>
            <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: C.text, fontSize: 22, fontWeight: '800' }}>{group.name}</Text>
                <Body style={{ color: C.muted }}>{group.mission.title[lang]}</Body>
              </View>
              <Pill
                text={group.status === 'complete' ? t('groupComplete') : `+${group.bonus_points}`}
                color={group.status === 'complete' ? C.ok : C.accent}
              />
            </Row>
            <Body style={{ color: C.muted, fontSize: 13 }}>
              {t('groupProgress')
                .replace('{done}', String(group.done_count))
                .replace('{total}', String(group.total_members))}
            </Body>
            <Progress value={group.done_count} max={group.total_members} />
            {group.status === 'complete' ? (
              <Body style={{ color: C.ok }}>
                {t('groupAllDone')} {t('groupBonusEach').replace('{n}', String(group.bonus_points))}
              </Body>
            ) : (
              <Body style={{ color: C.muted, fontSize: 13 }}>
                {group.bonus_percent}% · {t('groupBonusPercentHint')}
              </Body>
            )}
          </Card>

          <Card>
            <Label>{t('groupCode')}</Label>
            <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
              <Text selectable style={{ color: C.accent, fontSize: 26, fontWeight: '900', letterSpacing: 3 }}>
                {group.code}
              </Text>
              <SmallButton
                title={t('groupShare')}
                onPress={() =>
                  void Share.share({
                    message: `${t('groupCode')}: ${group.code} — ${t('appName')}`,
                  }).catch(() => {})
                }
              />
            </Row>
            <Body style={{ color: C.muted, fontSize: 13 }}>{t('groupCopyHint')}</Body>
          </Card>

          <Card>
            <Label>{t('groupMembers')}</Label>
            {group.members.map((member) => (
              <Row key={member.id} style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
                <Row style={{ flex: 1 }}>
                  <KangarooAvatar
                    config={member.avatar_config}
                    imageUrl={member.avatar_image_url}
                    size={30}
                    label={member.name}
                  />
                  <View style={{ flexShrink: 1 }}>
                    <Text style={{ color: C.text, fontWeight: '700' }} numberOfLines={1}>
                      {member.name}
                      {member.id === user.id ? ` (${t('you')})` : ''}
                      {member.id === group.owner_id ? ' 👑' : ''}
                    </Text>
                    <Body style={{ color: member.done ? C.ok : C.muted, fontSize: 12 }}>
                      {member.done ? t('groupDone') : t('groupNotDone')}
                      {member.bonus_paid
                        ? ` · ${t('groupBonusPaid')} +${member.bonus_points}`
                        : group.status === 'open'
                          ? ` · ${t('groupBonusPending')}`
                          : ''}
                    </Body>
                  </View>
                </Row>
                {member.done ? <Ionicons name="checkmark-circle" size={22} color={C.ok} /> : null}
              </Row>
            ))}
          </Card>

          {group.status === 'open' && mine && !mine.done ? (
            <Button
              title={t('groupDoMission')}
              onPress={() =>
                router.push({ pathname: '/mission/[id]', params: { id: group.mission.id } })
              }
            />
          ) : null}
          {group.status === 'open' && mine?.done ? (
            <Body style={{ color: C.muted }}>{t('groupMissionDone')}</Body>
          ) : null}

          {isOwner && group.status === 'open' ? (
            <Card>
              <Label>{t('groupInvite')}</Label>
              <Body style={{ color: C.muted, fontSize: 13 }}>{t('groupInviteHint')}</Body>
              {friendsToAdd.length === 0 ? (
                <Body style={{ color: C.muted }}>{t('groupNoFriends')}</Body>
              ) : null}
              {friendsToAdd.map((friend) => (
                <Row key={friend.id} style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
                  <Row style={{ flex: 1 }}>
                    <KangarooAvatar
                      config={friend.avatar_config}
                      imageUrl={friend.avatar_image_url}
                      size={26}
                      label={friend.name}
                    />
                    <Text style={{ color: C.text }}>{friend.name}</Text>
                  </Row>
                  <SmallButton
                    title={t('groupInvite')}
                    disabled={busy === `invite-${friend.id}` || group.total_members >= 8}
                    onPress={() => void invite(friend.id)}
                  />
                </Row>
              ))}
            </Card>
          ) : null}

          {group.status === 'open' ? (
            isOwner ? (
              <Button
                kind="ghost"
                title={t('groupClose')}
                onPress={() =>
                  confirmAction(
                    t('groupCloseTitle'),
                    t('groupCloseText'),
                    t('cancel'),
                    t('groupClose'),
                    () => void closeGroup(),
                  )
                }
              />
            ) : (
              <Button
                kind="ghost"
                title={t('groupLeave')}
                onPress={() =>
                  confirmAction(
                    t('groupLeaveTitle'),
                    t('groupLeaveText'),
                    t('cancel'),
                    t('groupLeave'),
                    () => void leaveGroup(),
                  )
                }
              />
            )
          ) : null}
        </>
      ) : !error ? (
        <ActivityIndicator color={C.accent} />
      ) : null}
    </Screen>
  );
}
