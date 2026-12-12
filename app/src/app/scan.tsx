import { CameraView, useCameraPermissions } from 'expo-camera';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Platform, StyleSheet, Text, TextInput, View } from 'react-native';

import { BackHeader, Body, Button, Card, Label, Screen, Title } from '@/components/ui';
import { C, R, S } from '@/constants/theme';
import { errorCode, type CompletionResult } from '@/lib/api';
import { errorKey } from '@/lib/missions';
import { submitCode } from '@/lib/offline';
import { useSession } from '@/lib/session';

type Phase =
  | { kind: 'scanning' }
  | { kind: 'busy' }
  | { kind: 'done'; result: CompletionResult }
  | { kind: 'queued' } // fără internet: codul așteaptă în coadă
  | { kind: 'error'; code: string };

/**
 * Deschis dintr-o misiune (cu `missionId`): acceptă doar codul acelei misiuni.
 * Deschis din listă, fără parametri: găsește misiunea după cod.
 */
export default function Scan() {
  const { missionId, title } = useLocalSearchParams<{ missionId?: string; title?: string }>();
  const { t, lang, user, serverUrl, setPoints } = useSession();
  const router = useRouter();
  const [permission, requestPermission] = useCameraPermissions();
  const [phase, setPhase] = useState<Phase>({ kind: 'scanning' });
  const [typed, setTyped] = useState('');
  const locked = useRef(false); // camera vede același cod de mai multe ori pe secundă

  async function submit(code: string) {
    if (!user || locked.current || !code.trim()) return;
    locked.current = true;
    setPhase({ kind: 'busy' });
    try {
      // Fără internet, codul intră în coada de pe telefon și se trimite singur mai târziu (lib/offline.ts).
      const out = await submitCode(serverUrl, user.id, code, missionId);
      if (out.kind === 'queued') {
        setPhase({ kind: 'queued' });
        return;
      }
      const result = out.result;
      setPoints(result.total_points);
      setPhase({ kind: 'done', result });
    } catch (e) {
      locked.current = false; // camera rămâne oprită până la „Scanează din nou”, dar codul se poate rescrie
      setPhase({ kind: 'error', code: errorCode(e) });
    }
  }

  function again() {
    locked.current = false;
    setTyped('');
    setPhase({ kind: 'scanning' });
  }

  if (phase.kind === 'queued') {
    return (
      <Screen scroll={false}>
        <View style={styles.center}>
          <Text style={{ fontSize: 64 }}>📡</Text>
          <Title>{t('queuedTitle')}</Title>
          <Body style={{ color: C.muted, textAlign: 'center' }}>{t('queuedNote')}</Body>
        </View>
        <Button title={t('queuedBack')} onPress={() => router.dismissTo('/missions')} />
      </Screen>
    );
  }

  if (phase.kind === 'done') {
    const { mission, points_awarded, total_points } = phase.result;
    return (
      <Screen scroll={false}>
        <View style={styles.center}>
          <Text style={{ fontSize: 64 }}>🎉</Text>
          <Title>{t('missionDone')}</Title>
          <Body style={{ color: C.muted, textAlign: 'center' }}>{mission.title[lang]}</Body>
          <Text style={styles.plus}>+{points_awarded}</Text>
          {phase.result.group_bonus.length > 0 ? (
            <Text style={{ color: C.accent, fontWeight: '800', textAlign: 'center' }}>
              {t('groupBonusEarned')} +
              {phase.result.group_bonus.reduce((sum, bonus) => sum + bonus.bonus_points, 0)}
            </Text>
          ) : null}
          <Body style={{ color: C.muted }}>
            {t('youHave')} {total_points} {t('points')}
          </Body>
        </View>
        <Button title={t('backToMissions')} onPress={() => router.dismissTo('/missions')} />
      </Screen>
    );
  }

  const busy = phase.kind === 'busy';
  const web = Platform.OS === 'web';

  return (
    <Screen>
      <BackHeader title={t('scanTitle')} label={t('back')} onBack={() => router.back()} />
      {title ? (
        <Body style={{ color: C.muted }}>
          {t('scanFor')}: <Text style={{ color: C.text, fontWeight: '700' }}>{title}</Text>
        </Body>
      ) : null}

      {phase.kind === 'error' ? (
        <Card style={{ borderColor: C.danger }}>
          <Body style={{ color: C.danger }}>{t(errorKey(phase.code))}</Body>
          <Button kind="secondary" title={t('scanAgain')} onPress={again} />
        </Card>
      ) : null}

      {web ? (
        <Body style={{ color: C.muted }}>{t('cameraWeb')}</Body>
      ) : !permission?.granted ? (
        <Card>
          <Body>{t('cameraNeeded')}</Body>
          <Button title={t('allowCamera')} onPress={() => void requestPermission()} />
        </Card>
      ) : (
        <>
          <View style={styles.camera}>
            <CameraView
              style={StyleSheet.absoluteFill}
              facing="back"
              active={phase.kind === 'scanning'}
              barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
              onBarcodeScanned={phase.kind === 'scanning' ? ({ data }) => void submit(data) : undefined}
            />
            <View pointerEvents="none" style={styles.frame} />
          </View>
          <Body style={{ color: C.muted, textAlign: 'center' }}>{busy ? t('checking') : t('scanHint')}</Body>
        </>
      )}

      <Card>
        <Label>{t('orTypeCode')}</Label>
        <TextInput
          value={typed}
          onChangeText={setTyped}
          placeholder={t('codePlaceholder')}
          placeholderTextColor={C.muted}
          autoCapitalize="characters"
          autoCorrect={false}
          returnKeyType="send"
          onSubmitEditing={() => void submit(typed)}
          style={styles.input}
        />
        <Button
          kind="secondary"
          title={busy ? t('checking') : t('send')}
          loading={busy}
          disabled={!typed.trim()}
          onPress={() => void submit(typed)}
        />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: S.sm },
  plus: { color: C.accent, fontSize: 72, fontWeight: '900' },
  camera: { aspectRatio: 1, borderRadius: R.lg, overflow: 'hidden', backgroundColor: '#000' },
  frame: {
    position: 'absolute',
    top: '18%',
    left: '18%',
    right: '18%',
    bottom: '18%',
    borderWidth: 3,
    borderColor: C.accent,
    borderRadius: R.md,
  },
  input: {
    backgroundColor: C.bg,
    borderColor: C.border,
    borderWidth: 1,
    borderRadius: R.sm,
    color: C.text,
    paddingHorizontal: S.md,
    paddingVertical: 14,
    fontSize: 17,
    letterSpacing: 1,
  },
});
