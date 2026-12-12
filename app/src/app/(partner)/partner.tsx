import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, RefreshControl, StyleSheet, Text, TextInput, View } from 'react-native';

import { Body, Button, Card, Chip, Label, Pill, Row, Screen, Title } from '@/components/ui';
import { C, R, S } from '@/constants/theme';
import { api, errorCode, type CustomConfig, type DraftRejected, type MissionDraft, type PartnerMission } from '@/lib/api';
import type { StringKey } from '@/lib/i18n';
import { errorKey, formatEur, formatWhen, missionBadge, platformName } from '@/lib/missions';
import { useSession } from '@/lib/session';

/** Ciorna pe care o poate ajusta partenerul înainte de „Publică”: titlul, punctele, bonusul de grup și plafonul. */
type Editable = {
  draft: MissionDraft;
  title: string;
  points: string;
  cap: string;
  groupBonus: number;
  /** Răspunsurile secrete acceptate (text), separate prin virgulă. */
  answers: string;
  /** Varianta corectă (choice). */
  correct: number;
};

const PROOF_KIND_KEY = {
  qr: 'proofKindQr',
  text: 'proofKindText',
  choice: 'proofKindChoice',
  confirm: 'proofKindConfirm',
  post: 'proofKindPost',
  photo: 'proofKindPhoto',
} as const;

const GROUP_BONUS_OPTIONS = [10, 20, 30, 50];

export default function Partner() {
  const { t, lang, user, serverUrl, setPartnerName } = useSession();
  const router = useRouter();
  const [name, setName] = useState(user?.partner_name ?? '');
  const [sentence, setSentence] = useState('');
  const [edit, setEdit] = useState<Editable | null>(null);
  const [busy, setBusy] = useState<'draft' | 'publish' | null>(null);
  const [error, setError] = useState<StringKey | null>(null);
  const [rejected, setRejected] = useState<DraftRejected['rejected'] | null>(null);
  const [missions, setMissions] = useState<PartnerMission[] | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const userId = user?.id;

  const load = useCallback(async () => {
    if (!userId) return;
    try {
      setMissions(await api<PartnerMission[]>(serverUrl, `/api/partner/missions?user_id=${userId}`));
    } catch {
      // lista rămâne cum era; eroarea de server se vede la următoarea acțiune
    }
  }, [serverUrl, userId]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  if (!user) return null;

  async function makeDraft() {
    if (!user) return;
    if (!name.trim()) return setError('err_partner_name_missing');
    if (sentence.trim().length < 3) return setError('errSentence');
    setBusy('draft');
    setError(null);
    setRejected(null);
    try {
      if (name.trim() !== user.partner_name && !(await setPartnerName(name))) throw new Error('server');
      const draft = await api<MissionDraft | DraftRejected>(serverUrl, '/api/partner/draft', {
        method: 'POST',
        body: { user_id: user.id, sentence },
        timeoutMs: 30000, // modelul, când va fi pornit, poate dura câteva secunde
      });
      if (draft.rejected) {
        setRejected(draft.rejected);
        return;
      }
      setEdit({
        draft,
        answers: (draft.config?.answers ?? []).join(', '),
        correct: draft.config?.correct ?? 0,
        title: lang === 'ro' ? draft.title_ro : draft.title_en,
        points: String(draft.points),
        cap: String(draft.cap),
        groupBonus: draft.group_bonus_percent,
      });
    } catch (e) {
      const code = errorCode(e);
      setError(code === 'unknown' ? 'errorServer' : errorKey(code));
    } finally {
      setBusy(null);
    }
  }

  async function publish() {
    if (!user || !edit) return;
    const points = Number(edit.points);
    const cap = Number(edit.cap);
    const numbersOk =
      Number.isInteger(points) && Number.isInteger(cap) && points >= 1 && points <= 500 && cap >= 1 && cap <= 10000;
    if (!numbersOk || !edit.title.trim()) return setError('errNumbers');
    if (edit.draft.config?.proof === 'text' && !edit.answers.trim()) return setError('err_bad_config');
    setBusy('publish');
    setError(null);
    try {
      const { draft } = edit;
      let config: CustomConfig | null = draft.config;
      if (config?.proof === 'text') {
        config = { ...config, answers: edit.answers.split(',').map((a) => a.trim()).filter(Boolean) };
      } else if (config?.proof === 'choice') {
        config = { ...config, correct: edit.correct };
      }
      const mission = await api<PartnerMission>(serverUrl, '/api/partner/missions', {
        method: 'POST',
        body: {
          user_id: user.id,
          type: draft.type,
          config,
          // titlul editat merge în limba în care lucrează partenerul; cealaltă limbă rămâne cum a venit
          title_ro: lang === 'ro' ? edit.title : draft.title_ro,
          title_en: lang === 'en' ? edit.title : draft.title_en,
          desc_ro: draft.desc_ro,
          desc_en: draft.desc_en,
          points,
          group_bonus_percent: edit.groupBonus,
          cap,
          starts_at: draft.starts_at,
          ends_at: draft.ends_at,
        },
      });
      setEdit(null);
      setSentence('');
      router.push({ pathname: '/partner-mission/[id]', params: { id: mission.id } });
    } catch (e) {
      const code = errorCode(e);
      setError(code === 'unknown' ? 'errorServer' : errorKey(code));
    } finally {
      setBusy(null);
    }
  }

  const capNumber = Number(edit?.cap);
  const maxCost = edit && Number.isFinite(capNumber) ? capNumber * edit.draft.price_per_visit_eur : null;

  return (
    <Screen
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          tintColor={C.accent2}
          onRefresh={async () => {
            setRefreshing(true);
            await load();
            setRefreshing(false);
          }}
        />
      }>
      <Title style={{ color: C.accent2 }}>{t('partnerTabMissions')}</Title>

      {edit ? (
        <Card style={{ borderColor: C.accent2 }}>
          <Title style={{ fontSize: 20 }}>{t('draftTitle')}</Title>

          <Label>{t('fieldTitle')}</Label>
          <TextInput
            value={edit.title}
            onChangeText={(title) => setEdit({ ...edit, title })}
            maxLength={80}
            style={styles.input}
          />

          <Row style={{ flexWrap: 'nowrap', alignItems: 'flex-start' }}>
            <View style={{ flex: 1, gap: S.sm }}>
              <Label>{t('fieldPoints')}</Label>
              <TextInput
                value={edit.points}
                onChangeText={(points) => setEdit({ ...edit, points: points.replace(/\D/g, '') })}
                keyboardType="number-pad"
                maxLength={3}
                style={styles.input}
              />
            </View>
            <View style={{ flex: 1, gap: S.sm }}>
              <Label>{t('fieldCap')}</Label>
              <TextInput
                value={edit.cap}
                onChangeText={(cap) => setEdit({ ...edit, cap: cap.replace(/\D/g, '') })}
                keyboardType="number-pad"
                maxLength={5}
                style={styles.input}
              />
            </View>
          </Row>

          <Label>{t('fieldGroupBonus')}</Label>
          <Row>
            {GROUP_BONUS_OPTIONS.map((option) => (
              <Chip
                key={option}
                label={`${option}%`}
                selected={edit.groupBonus === option}
                onPress={() => setEdit({ ...edit, groupBonus: option })}
              />
            ))}
          </Row>
          <Body style={{ color: C.muted, fontSize: 13 }}>{t('fieldGroupBonusHint')}</Body>
          <Body style={{ color: C.accent, fontWeight: '700' }}>
            {t('groupBonusPreview').replace(
              '{n}',
              String(Math.max(1, Math.round((Number(edit.points) * edit.groupBonus) / 100))),
            )}
          </Body>

          <Label>{t('fieldType')}</Label>
          <Body>{edit.draft.type === 'stand_qr' ? t('typeStandQr') : t(PROOF_KIND_KEY[edit.draft.proof])}</Body>

          {edit.draft.config?.proof === 'text' ? (
            <>
              <Label>{t('fieldAnswer')}</Label>
              <TextInput
                value={edit.answers}
                onChangeText={(answers) => setEdit({ ...edit, answers })}
                maxLength={200}
                style={styles.input}
              />
            </>
          ) : null}
          {edit.draft.config?.proof === 'photo' && edit.draft.config.criteria ? (
            <>
              <Label>{t('photoMustShow')}</Label>
              <Body>{edit.draft.config.criteria[lang]}</Body>
            </>
          ) : null}
          {edit.draft.config?.proof === 'post' ? (
            <>
              <Label>{t('postMustContain')}</Label>
              <Row>
                {[...(edit.draft.config.hashtags ?? []), ...(edit.draft.config.handles ?? [])].map((tag) => (
                  <Pill key={tag} text={tag} color={C.accent2} />
                ))}
              </Row>
              <Body style={{ color: C.muted, fontSize: 14 }}>
                {t('postPlatforms')}:{' '}
                {(edit.draft.config.platforms ?? []).length
                  ? (edit.draft.config.platforms ?? []).map(platformName).join(', ')
                  : t('postAnyPlatform')}
              </Body>
              {edit.draft.config.caption ? (
                <Text selectable style={{ color: C.text, fontSize: 16, lineHeight: 22 }}>
                  {edit.draft.config.caption[lang]}
                </Text>
              ) : null}
            </>
          ) : null}
          {edit.draft.config?.proof === 'choice' ? (
            <>
              <Body>{edit.draft.config.question?.[lang]}</Body>
              <Label>{t('fieldCorrect')}</Label>
              <Row>
                {(edit.draft.config.options ?? []).map((option, i) => (
                  <Chip
                    key={i}
                    label={option[lang]}
                    selected={edit.correct === i}
                    onPress={() => setEdit({ ...edit, correct: i })}
                  />
                ))}
              </Row>
            </>
          ) : null}

          <Label>{t('fieldInterval')}</Label>
          <Body>
            {edit.draft.starts_at ? formatWhen(edit.draft.starts_at, lang) : '…'} →{' '}
            {edit.draft.ends_at ? formatWhen(edit.draft.ends_at, lang) : '…'}
          </Body>

          <Label>{t('fieldDescription')}</Label>
          <Body>{lang === 'ro' ? edit.draft.desc_ro : edit.draft.desc_en}</Body>

          {maxCost !== null ? (
            <>
              <Label>{t('maxCost')}</Label>
              <Body>
                <Text style={{ color: C.accent2, fontWeight: '800' }}>{formatEur(maxCost, lang)}</Text>{' '}
                <Text style={{ color: C.muted }}>
                  ({formatEur(edit.draft.price_per_visit_eur, lang)} {t('perVisit')})
                </Text>
              </Body>
            </>
          ) : null}

          {edit.draft.notes.map((n) => (
            <Body key={n.ro} style={{ color: C.muted, fontSize: 13 }}>
              • {n[lang]}
            </Body>
          ))}
          {edit.draft.source === 'rules' ? (
            <Body style={{ color: C.muted, fontSize: 13 }}>• {t('draftSourceRules')}</Body>
          ) : null}

          {error ? <Body style={{ color: C.danger }}>{t(error)}</Body> : null}
          <Button
            title={busy === 'publish' ? t('publishing') : t('publish')}
            loading={busy === 'publish'}
            onPress={() => void publish()}
          />
          <Button
            kind="ghost"
            title={t('discard')}
            onPress={() => {
              setEdit(null);
              setError(null);
            }}
          />
        </Card>
      ) : (
        <Card>
          <Label>{t('standName')}</Label>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder={t('standNamePlaceholder')}
            placeholderTextColor={C.muted}
            maxLength={40}
            style={styles.input}
          />

          <Label>{t('newMission')}</Label>
          <Body style={{ color: C.muted, fontSize: 14 }}>{t('sentenceHint')}</Body>
          <TextInput
            value={sentence}
            onChangeText={setSentence}
            placeholder={t('sentencePlaceholder')}
            placeholderTextColor={C.muted}
            multiline
            maxLength={400}
            style={[styles.input, { minHeight: 96, textAlignVertical: 'top' }]}
          />

          {rejected ? (
            <>
              <Label>{t('rejectedTitle')}</Label>
              <Body style={{ color: C.danger }}>{rejected[lang]}</Body>
            </>
          ) : null}
          {error ? <Body style={{ color: C.danger }}>{t(error)}</Body> : null}
          <Button
            title={busy === 'draft' ? t('making') : t('makeMission')}
            loading={busy === 'draft'}
            onPress={() => void makeDraft()}
          />
          {sentence ? null : (
            <Button kind="ghost" title={t('useExample')} onPress={() => setSentence(t('sentenceExample'))} />
          )}
        </Card>
      )}

      {missions?.length === 0 ? <Body style={{ color: C.muted }}>{t('myMissionsEmpty')}</Body> : null}
      {missions?.map((m) => {
        const badge = missionBadge(m);
        return (
          <Pressable
            key={m.id}
            accessibilityRole="button"
            onPress={() => router.push({ pathname: '/partner-mission/[id]', params: { id: m.id } })}
            style={({ pressed }) => [styles.mission, pressed && { opacity: 0.8 }]}>
            <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
              <Text style={{ color: C.text, fontSize: 17, fontWeight: '700', flex: 1 }}>{m.title[lang]}</Text>
              <Pill text={`+${m.points}`} color={C.accent2} />
            </Row>
            <Body style={{ color: C.muted, fontSize: 14 }}>
              {m.visits}
              {m.cap !== null ? ` ${t('visitsOf')} ${m.cap}` : ''} {t('peopleCame')} · {formatEur(m.cost_eur, lang)}
            </Body>
            {badge && !m.done ? <Text style={{ color: badge.color, fontWeight: '700' }}>{t(badge.key)}</Text> : null}
          </Pressable>
        );
      })}
    </Screen>
  );
}

const styles = StyleSheet.create({
  input: {
    backgroundColor: C.bg,
    borderColor: C.border,
    borderWidth: 1,
    borderRadius: R.sm,
    color: C.text,
    paddingHorizontal: S.md,
    paddingVertical: 12,
    fontSize: 16,
  },
  mission: {
    backgroundColor: C.card,
    borderRadius: R.md,
    borderWidth: 1,
    borderColor: C.border,
    padding: S.md,
    gap: S.xs,
  },
});
