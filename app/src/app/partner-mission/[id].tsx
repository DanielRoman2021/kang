import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Image, Linking, StyleSheet, Text, View } from 'react-native';

import { BackHeader, Body, Button, Card, Label, Pill, Row, Screen } from '@/components/ui';
import { C, R, S } from '@/constants/theme';
import { api, errorCode, type PartnerReport, type PostStats } from '@/lib/api';
import { errorKey, formatEur, formatWhen, missionBadge, platformName } from '@/lib/missions';
import { useSession } from '@/lib/session';

const REFRESH_MS = 3000;

/** Raportul unei misiuni, pentru partenerul ei. Se reîmprospătează singur cât e deschis. */
export default function PartnerMission() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, lang, user, serverUrl } = useSession();
  const router = useRouter();
  const [report, setReport] = useState<PartnerReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const userId = user?.id;

  useFocusEffect(
    useCallback(() => {
      if (!userId) return;
      let cancelled = false;
      const load = () =>
        api<PartnerReport>(serverUrl, `/api/partner/missions/${id}/report?user_id=${userId}`).then(
          (r) => {
            if (cancelled) return;
            setReport(r);
            setError(null);
          },
          (e) => !cancelled && setError(errorCode(e)),
        );
      void load();
      const timer = setInterval(load, REFRESH_MS);
      return () => {
        cancelled = true;
        clearInterval(timer);
      };
    }, [serverUrl, id, userId]),
  );

  /** Partenerul s-a uitat la o postare nesigură: o aprobă sau o respinge (respingerea ia punctele înapoi). */
  async function review(completionId: string, approve: boolean) {
    if (!userId || !report) return;
    try {
      const posts = await api<PostStats>(
        serverUrl,
        `/api/partner/missions/${report.id}/posts/${completionId}/review`,
        { method: 'POST', body: { user_id: userId, approve } },
      );
      setReport((r) => (r ? { ...r, posts } : r));
    } catch (e) {
      setError(errorCode(e));
    }
  }

  const badge = report ? missionBadge(report) : null;
  const peak = report ? Math.max(1, ...report.by_hour.map((h) => h.visits)) : 1;

  return (
    <Screen>
      <BackHeader title={report?.title[lang] ?? t('report')} label={t('back')} onBack={() => router.back()} />

      {error && !report ? (
        <Body style={{ color: C.danger }}>{t(error === 'unknown' ? 'errorServer' : errorKey(error))}</Body>
      ) : null}
      {!report && !error ? <ActivityIndicator color={C.accent2} /> : null}

      {report && userId ? (
        <>
          <Card style={{ alignItems: 'center' }}>
            {report.code ? <Label>{t('showQr')}</Label> : null}
            {report.code ? (
            <>
            <View style={styles.qr}>
              <Image
                source={{ uri: `${serverUrl}/api/partner/missions/${report.id}/qr.png?user_id=${userId}` }}
                style={{ width: 220, height: 220 }}
                resizeMode="contain"
                accessibilityLabel={report.code}
              />
            </View>
            <Text style={styles.code}>{report.code}</Text>
            </>
            ) : null}
            <Body style={{ color: C.muted, fontSize: 14, textAlign: 'center' }}>
              +{report.points} {t('points')}
              {report.ends_at ? ` · ${t('endsAt').toLowerCase()} ${formatWhen(report.ends_at, lang)}` : ''}
            </Body>
            {badge && !report.done ? <Text style={{ color: badge.color, fontWeight: '700' }}>{t(badge.key)}</Text> : null}
          </Card>

          <Card>
            <Label>{t('report')}</Label>
            <Line label={t('reportPeople')}>
              {report.visits}
              {report.cap !== null ? ` ${t('visitsOf')} ${report.cap}` : ''}
            </Line>
            <Line label={t('reportWithAccount')}>{report.with_festival_account}</Line>
            <Line label={t('reportPointsGiven')}>{report.points_given}</Line>
            {report.unverified_visits > 0 ? (
              <Line label={t('reportUnverified')}>{report.unverified_visits}</Line>
            ) : null}
            <Line label={t('fieldGroupBonus')}>
              {report.group_bonus_percent}% · +{report.group_bonus_points}
            </Line>
            {report.max_cost_eur !== null ? (
              <Line label={t('reportBudget')}>{formatEur(report.max_cost_eur, lang)}</Line>
            ) : null}

            <Label>{t('reportByHour')}</Label>
            {report.by_hour.length === 0 ? (
              <Body style={{ color: C.muted }}>{t('reportNoVisits')}</Body>
            ) : (
              <Row style={{ alignItems: 'flex-end', flexWrap: 'nowrap', gap: S.xs }}>
                {report.by_hour.map((h) => (
                  <View key={h.hour} style={{ alignItems: 'center', flex: 1, maxWidth: 56 }}>
                    <Text style={{ color: C.text, fontSize: 12, fontWeight: '700' }}>{h.visits}</Text>
                    <View style={[styles.bar, { height: 8 + (h.visits / peak) * 56 }]} />
                    <Text style={{ color: C.muted, fontSize: 11 }}>{h.hour}</Text>
                  </View>
                ))}
              </Row>
            )}
          </Card>

          {report.posts ? (
            <Card>
              <Label>{t(report.proof === 'photo' ? 'reportPhotos' : 'reportPosts')}</Label>
              <Line label={t(report.proof === 'photo' ? 'reportPhotosVerified' : 'reportPostsVerified')}>
                {report.posts.verified}
              </Line>
              {report.proof === 'post' ? (
                <>
                  <Line label={t('reportPostsByLink')}>{report.posts.verified_by_link}</Line>
                  <Line label={t('reportPostsByShot')}>{report.posts.verified_by_screenshot}</Line>
                </>
              ) : null}
              <Line label={t('reportPostsReview')}>{report.posts.needs_review}</Line>
              {report.posts.items.length === 0 ? <Body style={{ color: C.muted }}>{t('reportPostNone')}</Body> : null}
              {report.posts.items.map((p) => (
                <View key={p.id} style={styles.post}>
                  <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
                    <Text style={{ color: C.text, fontWeight: '700', flex: 1 }}>
                      {p.user_name}
                      {p.author ? ` · @${p.author}` : ''}
                      {p.platform ? ` · ${platformName(p.platform)}` : ''}
                    </Text>
                    <Pill
                      text={t(p.status === 'review' ? 'postPillReview' : 'postPillVerified')}
                      color={p.status === 'review' ? C.danger : C.ok}
                    />
                  </Row>
                  {p.has_image && (p.status === 'review' || p.method === 'photo') ? (
                    <Image
                      source={{
                        uri: `${serverUrl}/api/partner/missions/${report.id}/posts/${p.id}/image?user_id=${userId}`,
                      }}
                      style={styles.shot}
                      resizeMode="contain"
                    />
                  ) : null}
                  {p.note && p.status === 'review' && !p.note.startsWith('ai_') ? (
                    <Body style={{ color: C.muted, fontSize: 13 }}>{p.note}</Body>
                  ) : null}
                  {p.url ? (
                    <Button kind="secondary" title={t('reportPostOpen')} onPress={() => void Linking.openURL(p.url!)} />
                  ) : null}
                  {p.status === 'review' ? (
                    <Row>
                      <Button title={t('reportPostApprove')} onPress={() => void review(p.id, true)} />
                      <Button
                        kind="secondary"
                        title={t('reportPostReject')}
                        onPress={() => void review(p.id, false)}
                      />
                    </Row>
                  ) : null}
                </View>
              ))}
            </Card>
          ) : null}

          {/* Ultimul rând al raportului: câți oameni au ajuns la partener și cât îl costă. */}
          <Card style={{ borderColor: C.accent2, backgroundColor: C.cardHi }}>
            <Text style={styles.bottomLine}>
              {report.posts
                ? t(report.proof === 'photo' ? 'reportPhotoBottomLine' : 'reportPostBottomLine').replace(
                    '{n}',
                    String(report.posts.verified),
                  )
                : t('reportBottomLine')
                    .replace('{n}', String(report.visits))
                    .replace('{cost}', formatEur(report.cost_eur, lang))}
            </Text>
            <Body style={{ color: C.muted, fontSize: 13 }}>
              {formatEur(report.price_per_visit_eur, lang)} {t('perVisit')}
            </Body>
          </Card>
        </>
      ) : null}
    </Screen>
  );
}

function Line({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
      <Body style={{ color: C.muted, flex: 1 }}>{label}</Body>
      <Text style={{ color: C.text, fontSize: 17, fontWeight: '800' }}>{children}</Text>
    </Row>
  );
}

const styles = StyleSheet.create({
  qr: { backgroundColor: '#fff', padding: S.sm, borderRadius: R.md },
  code: { color: C.text, fontSize: 22, fontWeight: '800', letterSpacing: 2 },
  post: { borderTopColor: C.border, borderTopWidth: 1, gap: S.sm, paddingTop: S.sm },
  shot: { width: '100%', height: 320, backgroundColor: C.bg, borderRadius: R.sm },
  bar: { width: '100%', backgroundColor: C.accent2, borderRadius: 4 },
  bottomLine: { color: C.text, fontSize: 20, fontWeight: '800', lineHeight: 27 },
});
