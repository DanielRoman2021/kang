import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Image, Pressable, RefreshControl, Share, StyleSheet, Text, View } from 'react-native';

import { KangarooAvatar } from '@/components/kangaroo';
import { Body, Button, Card, Input, Label, Pill, Row, Screen, SmallButton, Title } from '@/components/ui';
import { C, S } from '@/constants/theme';
import { api, errorCode, type Group, type SocialOverview, type SocialUser } from '@/lib/api';
import { confirmAction } from '@/lib/confirm';
import { errorKey } from '@/lib/missions';
import { useSession } from '@/lib/session';

type Load = {
  social: SocialOverview | null;
  groups: Group[];
  failed: boolean;
};

export default function Friends() {
  const { t, lang, user, serverUrl, refreshUser } = useSession();
  const router = useRouter();
  const [load, setLoad] = useState<Load>({ social: null, groups: [], failed: false });
  const [refreshing, setRefreshing] = useState(false);
  const [friendCode, setFriendCode] = useState('');
  const [groupCode, setGroupCode] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState<{ text: string; error?: boolean } | null>(null);
  const userId = user?.id;

  const loadData = useCallback(async () => {
    if (!userId) return;
    try {
      const [social, groups] = await Promise.all([
        api<SocialOverview>(serverUrl, `/api/social/overview?user_id=${userId}`),
        api<Group[]>(serverUrl, `/api/groups?user_id=${userId}`),
      ]);
      setLoad({ social, groups, failed: false });
      void refreshUser(); // punctele se pot schimba când termină un grup
    } catch {
      setLoad((s) => ({ ...s, failed: true }));
    }
  }, [serverUrl, userId, refreshUser]);

  useFocusEffect(
    useCallback(() => {
      void loadData();
    }, [loadData]),
  );

  if (!user) return null;

  const social = load.social;

  async function run(key: string, action: () => Promise<void>) {
    setBusy(key);
    setNote(null);
    try {
      await action();
      await loadData();
    } catch (e) {
      const code = errorCode(e);
      setNote({ text: t(errorKey(code)), error: true });
    } finally {
      setBusy(null);
    }
  }

  function shareCode(code: string, kind: 'friend' | 'group') {
    void Share.share({
      message:
        kind === 'friend'
          ? `${t('friendCode')}: ${code} — ${t('appName')}`
          : `${t('groupCode')}: ${code} — ${t('appName')}`,
    }).catch(() => {});
  }

  function addFriend() {
    if (!user) return;
    const code = friendCode.trim().toUpperCase();
    if (!code) return;
    void run('add', async () => {
      await api(serverUrl, '/api/social/request', {
        method: 'POST',
        body: { user_id: user.id, code },
      });
      setFriendCode('');
      setNote({ text: t('requestSent') });
    });
  }

  function accept(requestId: string) {
    if (!user) return;
    void run(`accept-${requestId}`, async () => {
      await api(serverUrl, '/api/social/accept', {
        method: 'POST',
        body: { user_id: user.id, request_id: requestId },
      });
      setNote({ text: t('requestAccepted') });
    });
  }

  function decline(requestId: string) {
    if (!user) return;
    void run(`decline-${requestId}`, async () => {
      await api(serverUrl, '/api/social/decline', {
        method: 'POST',
        body: { user_id: user.id, request_id: requestId },
      });
    });
  }

  function removeFriend(friend: SocialUser) {
    if (!user) return;
    confirmAction(t('removeFriend'), t('removeFriendText'), t('cancel'), t('removeFriend'), () => {
      void run(`remove-${friend.id}`, async () => {
        await api(serverUrl, `/api/social/friends/${friend.id}?user_id=${user.id}`, { method: 'DELETE' });
      });
    });
  }

  function joinGroup() {
    if (!user) return;
    const code = groupCode.trim().toUpperCase();
    if (!code) return;
    void run('join', async () => {
      const group = await api<Group>(serverUrl, '/api/groups/join', {
        method: 'POST',
        body: { user_id: user.id, code },
      });
      setGroupCode('');
      router.push({ pathname: '/group/[id]', params: { id: group.id } });
    });
  }

  async function refresh() {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  }

  return (
    <Screen
      refreshControl={
        <RefreshControl refreshing={refreshing} tintColor={C.accent} onRefresh={() => void refresh()} />
      }>
      <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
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
          <Title>{t('tabFriends')}</Title>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={{ color: C.accent, fontSize: 30, fontWeight: '900' }}>{user.points}</Text>
          <Body style={{ color: C.muted, fontSize: 13 }}>{t('points')}</Body>
        </View>
      </Row>

      {load.failed ? <Body style={{ color: C.danger }}>{t('errorServer')}</Body> : null}
      {note ? <Body style={{ color: note.error ? C.danger : C.ok }}>{note.text}</Body> : null}

      {social ? (
        <Card>
          <Label>{t('friendCode')}</Label>
          <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
            <Text selectable style={{ color: C.accent, fontSize: 30, fontWeight: '900', letterSpacing: 4 }}>
              {social.friend_code}
            </Text>
            <SmallButton title={t('shareCode')} onPress={() => shareCode(social.friend_code, 'friend')} />
          </Row>
          <Body style={{ color: C.muted, fontSize: 13 }}>{t('friendCodeHint')}</Body>
          <View style={styles.qrWrap}>
            <Image
              source={{ uri: `${serverUrl}/api/social/qr.png?user_id=${user.id}` }}
              style={styles.qr}
              resizeMode="contain"
              accessibilityLabel={`${t('friendQr')}: ${social.friend_code}`}
            />
          </View>
          <Body style={{ color: C.muted, fontSize: 13, textAlign: 'center' }}>{t('friendQrHint')}</Body>
        </Card>
      ) : null}

      <Card>
        <Label>{t('addFriend')}</Label>
        <Input
          value={friendCode}
          onChangeText={setFriendCode}
          placeholder={t('friendCodePlaceholder')}
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={12}
          returnKeyType="send"
          onSubmitEditing={addFriend}
        />
        <Button
          title={t('addFriendAction')}
          loading={busy === 'add'}
          disabled={!friendCode.trim() || busy !== null}
          onPress={addFriend}
        />
        <Button kind="secondary" title={t('scanFriend')} onPress={() => router.push('/friend-scan')} />
        <Body style={{ color: C.muted, fontSize: 13 }}>{t('addFriendHint')}</Body>
      </Card>

      {social && social.incoming.length > 0 ? (
        <Card>
          <Label>{t('incomingRequests')}</Label>
          {social.incoming.map((request) => (
            <Row key={request.id} style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
              <Row style={{ flex: 1 }}>
                <KangarooAvatar
                  config={request.user.avatar_config}
                  imageUrl={request.user.avatar_image_url}
                  size={28}
                  label={request.user.name}
                />
                <Text style={{ color: C.text, fontWeight: '700', flexShrink: 1 }} numberOfLines={1}>
                  {request.user.name}
                </Text>
              </Row>
              <Row>
                <SmallButton
                  title={t('accept')}
                  disabled={busy !== null}
                  onPress={() => accept(request.id)}
                />
                <SmallButton
                  title={t('decline')}
                  color={C.muted}
                  disabled={busy !== null}
                  onPress={() => decline(request.id)}
                />
              </Row>
            </Row>
          ))}
        </Card>
      ) : null}

      {social && social.outgoing.length > 0 ? (
        <Card>
          <Label>{t('outgoingRequests')}</Label>
          {social.outgoing.map((request) => (
            <Row key={request.id}>
              <KangarooAvatar
                config={request.user.avatar_config}
                imageUrl={request.user.avatar_image_url}
                size={24}
                label={request.user.name}
              />
              <Body style={{ color: C.muted }}>{request.user.name}</Body>
            </Row>
          ))}
        </Card>
      ) : null}

      <Card>
        <Label>{t('leaderboard')}</Label>
        {social ? (
          social.leaderboard.map((row) => (
            <Row
              key={row.id}
              style={{
                justifyContent: 'space-between',
                flexWrap: 'nowrap',
                backgroundColor: row.is_me ? C.cardHi : 'transparent',
                borderRadius: 12,
                paddingVertical: 6,
                paddingHorizontal: 8,
              }}>
              <Row style={{ flex: 1 }}>
                <Text
                  style={{
                    color: row.rank <= 3 ? C.accent : C.muted,
                    fontWeight: '900',
                    width: 24,
                  }}>
                  {row.rank}
                </Text>
                <KangarooAvatar
                  config={row.avatar_config}
                  imageUrl={row.avatar_image_url}
                  size={24}
                  label={row.name}
                />
                <Text
                  style={{ color: C.text, fontWeight: row.is_me ? '900' : '600', flexShrink: 1 }}
                  numberOfLines={1}>
                  {row.name}
                  {row.is_me ? ` (${t('you')})` : ''}
                </Text>
              </Row>
              <Text style={{ color: C.accent, fontWeight: '800' }}>{row.points}</Text>
            </Row>
          ))
        ) : (
          <Body style={{ color: C.muted }}>{t('friendsEmpty')}</Body>
        )}
        <Body style={{ color: C.muted, fontSize: 13 }}>{t('leaderboardHint')}</Body>
      </Card>

      <Card>
        <Label>{t('friendsList')}</Label>
        {social && social.friends.length > 0 ? (
          social.friends.map((friend) => (
            <Row key={friend.id} style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
              <Row style={{ flex: 1 }}>
                <KangarooAvatar
                  config={friend.avatar_config}
                  imageUrl={friend.avatar_image_url}
                  size={24}
                  label={friend.name}
                />
                <Text style={{ color: C.text, fontWeight: '600', flexShrink: 1 }} numberOfLines={1}>
                  {friend.name}
                </Text>
              </Row>
              <Row>
                <Text style={{ color: C.muted }}>{friend.points}</Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('removeFriend')}
                  onPress={() => removeFriend(friend)}
                  hitSlop={10}>
                  <Ionicons name="person-remove-outline" size={20} color={C.danger} />
                </Pressable>
              </Row>
            </Row>
          ))
        ) : (
          <Body style={{ color: C.muted }}>{t('friendsEmpty')}</Body>
        )}
      </Card>

      <Card>
        <Label>{t('groupsTitle')}</Label>
        <Body style={{ color: C.muted, fontSize: 13 }}>{t('groupsHint')}</Body>
        {load.groups.length === 0 ? <Body style={{ color: C.muted }}>{t('groupsEmpty')}</Body> : null}
        {load.groups.map((group) => (
          <Pressable
            key={group.id}
            accessibilityRole="button"
            onPress={() => router.push({ pathname: '/group/[id]', params: { id: group.id } })}
            style={({ pressed }) => [
              { backgroundColor: C.cardHi, borderRadius: 12, padding: S.sm, gap: 4 },
              pressed && { opacity: 0.7 },
            ]}>
            <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
              <Text style={{ color: C.text, fontWeight: '700', flex: 1 }} numberOfLines={1}>
                {group.mission.title[lang]}
              </Text>
              <Pill
                text={group.status === 'complete' ? t('groupComplete') : `+${group.bonus_points}`}
                color={group.status === 'complete' ? C.ok : C.accent}
              />
            </Row>
            <Body style={{ color: C.muted, fontSize: 13 }}>
              {group.name} ·{' '}
              {t('groupProgress')
                .replace('{done}', String(group.done_count))
                .replace('{total}', String(group.total_members))}
            </Body>
          </Pressable>
        ))}
        <Button kind="secondary" title={t('createGroup')} onPress={() => router.push('/group-new')} />
      </Card>

      <Card>
        <Label>{t('joinGroup')}</Label>
        <Input
          value={groupCode}
          onChangeText={setGroupCode}
          placeholder={t('groupCodePlaceholder')}
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={12}
          returnKeyType="send"
          onSubmitEditing={joinGroup}
        />
        <Button
          title={t('join')}
          loading={busy === 'join'}
          disabled={!groupCode.trim() || busy !== null}
          onPress={joinGroup}
        />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  qrWrap: {
    alignSelf: 'center',
    backgroundColor: '#fff',
    padding: S.sm,
    borderRadius: 12,
  },
  qr: { width: 170, height: 170 },
});
