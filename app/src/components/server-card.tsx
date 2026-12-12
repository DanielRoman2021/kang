import { useEffect, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { C, R, S } from '@/constants/theme';
import { api } from '@/lib/api';
import { useSession } from '@/lib/session';

import { Button, Card, Label, Row } from './ui';

type Status = 'checking' | 'ok' | 'down';

/** Arată dacă serverul răspunde și lasă schimbarea adresei (laptop în rețea sau tunel). */
export function ServerCard() {
  const { t, serverUrl, setServerUrl } = useSession();
  const [draft, setDraft] = useState(serverUrl);
  // Rezultatul ultimei verificări, legat de adresa verificată; altă adresă = „verific…”.
  const [result, setResult] = useState<{ url: string; ok: boolean } | null>(null);

  const [tick, setTick] = useState(0); // crește la „Verifică”, ca să repete cererea

  useEffect(() => {
    let cancelled = false;
    api<{ ok: boolean }>(serverUrl, '/api/health', { timeoutMs: 4000 }).then(
      () => !cancelled && setResult({ url: serverUrl, ok: true }),
      () => !cancelled && setResult({ url: serverUrl, ok: false }),
    );
    return () => {
      cancelled = true;
    };
  }, [serverUrl, tick]);

  const status: Status = result?.url !== serverUrl ? 'checking' : result.ok ? 'ok' : 'down';
  const color = status === 'ok' ? C.ok : status === 'down' ? C.danger : C.muted;
  const text = status === 'ok' ? t('serverOk') : status === 'down' ? t('serverDown') : t('serverChecking');

  return (
    <Card>
      <Row style={{ justifyContent: 'space-between' }}>
        <Label>{t('serverAddress')}</Label>
        <Row>
          <View style={[styles.dot, { backgroundColor: color }]} />
          <Text style={{ color, fontWeight: '600' }}>{text}</Text>
        </Row>
      </Row>
      <TextInput
        value={draft}
        onChangeText={setDraft}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
        placeholder="http://192.168.1.5:8000"
        placeholderTextColor={C.muted}
        style={styles.input}
      />
      <Button
        kind="secondary"
        title={draft.trim() === serverUrl ? t('check') : t('save')}
        onPress={() => {
          if (draft.trim() !== serverUrl) return setServerUrl(draft);
          setResult(null);
          setTick((n) => n + 1);
        }}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  dot: { width: 10, height: 10, borderRadius: 5 },
  input: {
    backgroundColor: C.bg,
    borderColor: C.border,
    borderWidth: 1,
    borderRadius: R.sm,
    color: C.text,
    paddingHorizontal: S.md,
    paddingVertical: 12,
    fontSize: 15,
  },
});
