import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { KangarooAvatar } from '@/components/kangaroo';
import { ServerCard } from '@/components/server-card';
import { Body, Button, Card, Chip, Label, Row, Screen, Title } from '@/components/ui';
import { DEFAULT_AVATAR_CONFIG, FREE_FURS, FUR_LOOKS } from '@/constants/kangaroo';
import { C, R, S } from '@/constants/theme';
import { FESTIVAL_ACCOUNTS, type FestivalAccount } from '@/lib/i18n';
import { useSession } from '@/lib/session';

export default function Login() {
  const { t, lang, setLang, login } = useSession();
  const [name, setName] = useState('');
  const [fur, setFur] = useState<string>(FREE_FURS[0].id);
  const [account, setAccount] = useState<FestivalAccount | null>('nibiru');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showServer, setShowServer] = useState(false);

  async function submit() {
    if (!name.trim()) return setError(t('errorName'));
    setBusy(true);
    setError(null);
    try {
      await login({ name: name.trim(), avatar: '🦘', fur, festival_account: account });
    } catch {
      setError(t('errorServer'));
      setShowServer(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <Row style={{ justifyContent: 'flex-end' }}>
        <Chip label="RO" selected={lang === 'ro'} onPress={() => setLang('ro')} />
        <Chip label="EN" selected={lang === 'en'} onPress={() => setLang('en')} />
      </Row>

      <View style={{ gap: S.xs, marginTop: S.lg }}>
        <Text style={styles.brand}>{t('appName')}</Text>
        <Body style={{ color: C.muted }}>{t('tagline')}</Body>
      </View>

      <Card>
        <Title style={{ fontSize: 22 }}>{t('loginTitle')}</Title>

        <Label>{t('yourName')}</Label>
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder={t('namePlaceholder')}
          placeholderTextColor={C.muted}
          maxLength={40}
          returnKeyType="done"
          onSubmitEditing={submit}
          style={styles.input}
        />

        <Label>{t('pickFur')}</Label>
        <View style={{ alignItems: 'center' }}>
          <KangarooAvatar
            config={{ ...DEFAULT_AVATAR_CONFIG, fur }}
            size={110}
            label={t('avatarTitle')}
          />
        </View>
        <Row>
          {FREE_FURS.map((f) => {
            const selected = fur === f.id;
            return (
              <Pressable
                key={f.id}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => setFur(f.id)}
                style={[styles.furChip, selected && styles.furChipOn]}>
                <View style={[styles.swatch, { backgroundColor: FUR_LOOKS[f.id].color }]} />
                <Text style={{ color: selected ? C.bg : C.text, fontSize: 13, fontWeight: '700' }}>
                  {f.label[lang]}
                </Text>
              </Pressable>
            );
          })}
        </Row>

        <Label>{t('festivalAccount')}</Label>
        <Row>
          {FESTIVAL_ACCOUNTS.map((a) => (
            <Chip key={a.id} label={a.label} selected={account === a.id} onPress={() => setAccount(a.id)} />
          ))}
          <Chip label={t('noAccount')} selected={account === null} onPress={() => setAccount(null)} />
        </Row>
        <Body style={{ color: C.muted, fontSize: 13 }}>{t('festivalHint')}</Body>

        {error ? <Body style={{ color: C.danger }}>{error}</Body> : null}
        <Button title={busy ? t('entering') : t('enter')} loading={busy} onPress={submit} />
      </Card>

      {showServer ? (
        <ServerCard />
      ) : (
        <Button kind="ghost" title={t('server')} onPress={() => setShowServer(true)} />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  brand: { color: C.accent, fontSize: 34, fontWeight: '900', letterSpacing: 0.5 },
  input: {
    backgroundColor: C.bg,
    borderColor: C.border,
    borderWidth: 1,
    borderRadius: R.sm,
    color: C.text,
    paddingHorizontal: S.md,
    paddingVertical: 14,
    fontSize: 17,
  },
  furChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: C.cardHi,
    borderColor: C.border,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  furChipOn: { backgroundColor: C.accent, borderColor: C.accent },
  swatch: { width: 16, height: 16, borderRadius: 8 },
});
