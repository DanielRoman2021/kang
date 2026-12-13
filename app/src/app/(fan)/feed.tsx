import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, Text, View } from 'react-native';

import { KangarooAvatar } from '@/components/kangaroo';
import { ServerPage } from '@/components/server-page';
import { Body, Card, Row, Screen, Title } from '@/components/ui';
import { C, R } from '@/constants/theme';
import { FEED_FRIENDS, FEED_POSTS } from '@/lib/feed-demo';
import { useSession } from '@/lib/session';

const FRIENDS = new Map(FEED_FRIENDS.map((friend) => [friend.id, friend]));

/** Feed demonstrativ: comentariile prietenilor și două postări anonime; unde există, și clipul făcut din comentariu. */
export default function Feed() {
  const { t, lang, serverUrl } = useSession();
  const clips = `${serverUrl.replace(/\/+$/, '')}/clip/demo-`;

  return (
    <Screen>
      <Title>{t('tabFeed')}</Title>
      <Body style={{ color: C.muted }}>{t('feedHint')}</Body>

      {FEED_POSTS.map((post) => {
        const friend = post.friendId ? FRIENDS.get(post.friendId) : null;
        if (post.friendId && !friend) return null;
        return (
          <Card key={post.id}>
            <Row style={{ flexWrap: 'nowrap' }}>
              {friend ? (
                <KangarooAvatar config={friend.avatar} size={36} label={friend.name} />
              ) : (
                <View style={styles.anonAvatar} accessible accessibilityLabel={t('feedAnonymous')}>
                  <Ionicons name="person-outline" size={20} color={C.muted} />
                </View>
              )}
              <View style={{ flex: 1 }}>
                <Text style={styles.name}>{friend ? friend.name : t('feedAnonymous')}</Text>
                <Text style={styles.when}>{post.when[lang]}</Text>
              </View>
            </Row>
            <Text style={styles.comment}>{post.text[lang]}</Text>
            {post.clip ? (
              // clipul pornește fără sunet: sunt mai multe pe ecran
              <View style={styles.clip}>
                <ServerPage url={`${clips}${post.clip}?quiet=1`} />
              </View>
            ) : null}
          </Card>
        );
      })}
    </Screen>
  );
}

const styles = StyleSheet.create({
  name: { color: C.text, fontSize: 16, fontWeight: '800' },
  when: { color: C.muted, fontSize: 12 },
  // autor anonim: un cerc neutru, fără nume sau avatar real
  anonAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: C.cardHi,
    borderWidth: 1,
    borderColor: C.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  comment: { color: C.text, fontSize: 16, lineHeight: 23 },
  // clipul postării: 9:16, pe negru, fără derulare înăuntru
  clip: { height: 420, borderRadius: R.md, overflow: 'hidden', backgroundColor: '#000' },
});
