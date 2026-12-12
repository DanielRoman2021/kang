import { CameraView, scanFromURLAsync, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { ActivityIndicator, Platform, StyleSheet, Text, TextInput, View } from 'react-native';

import { KangarooAvatar } from '@/components/kangaroo';
import { BackHeader, Body, Button, Card, Label, Screen, Title } from '@/components/ui';
import { C, R, S } from '@/constants/theme';
import { api, errorCode, type SocialUser } from '@/lib/api';
import { errorKey } from '@/lib/missions';
import { useSession } from '@/lib/session';

const FRIEND_QR_PREFIX = 'MISIUNI:FRIEND:';

type FriendRequestResult = { status: 'pending' | 'accepted'; friend: SocialUser };

type Phase =
  | { kind: 'scanning' }
  | { kind: 'busy' }
  | { kind: 'done'; result: FriendRequestResult }
  | { kind: 'error'; code: string };

/** Codul scris de mână sau conținutul QR-ului de prietenie; null dacă nu e un cod de prieten. */
function parseFriendCode(raw: string): string | null {
  const text = raw.trim();
  if (text.toUpperCase().startsWith(FRIEND_QR_PREFIX)) {
    return text.slice(FRIEND_QR_PREFIX.length).trim().toUpperCase() || null;
  }
  return /^[A-Z0-9]{4,12}$/i.test(text) ? text.toUpperCase() : null;
}

/** Adaugă un prieten scanând codul lui QR sau alegând o poză cu codul. */
export default function FriendScan() {
  const { t, user, serverUrl } = useSession();
  const router = useRouter();
  const [permission, requestPermission] = useCameraPermissions();
  const [phase, setPhase] = useState<Phase>({ kind: 'scanning' });
  const [typed, setTyped] = useState('');
  const [picking, setPicking] = useState(false);
  const locked = useRef(false); // camera vede același cod de mai multe ori pe secundă

  async function submit(raw: string) {
    if (!user || locked.current) return;
    const code = parseFriendCode(raw);
    if (!code) {
      setPhase({ kind: 'error', code: 'not_friend_code' });
      return;
    }
    locked.current = true;
    setPhase({ kind: 'busy' });
    try {
      const result = await api<FriendRequestResult>(serverUrl, '/api/social/request', {
        method: 'POST',
        body: { user_id: user.id, code },
      });
      setPhase({ kind: 'done', result });
    } catch (e) {
      locked.current = false;
      setPhase({ kind: 'error', code: errorCode(e) });
    }
  }

  async function pickImage() {
    if (!user || picking) return;
    setPicking(true);
    setPhase({ kind: 'scanning' });
    locked.current = false;
    try {
      const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
      if (picked.canceled) return;
      const codes = await scanFromURLAsync(picked.assets[0].uri, ['qr']);
      if (codes.length === 0) {
        setPhase({ kind: 'error', code: 'no_qr' });
        return;
      }
      await submit(codes[0].data);
    } catch {
      setPhase({ kind: 'error', code: 'image_scan_failed' });
    } finally {
      setPicking(false);
    }
  }

  function again() {
    locked.current = false;
    setTyped('');
    setPhase({ kind: 'scanning' });
  }

  if (phase.kind === 'done') {
    const { friend, status } = phase.result;
    const accepted = status === 'accepted';
    return (
      <Screen scroll={false}>
        <View style={styles.center}>
          <Text style={{ fontSize: 64 }}>{accepted ? '🎉' : '📨'}</Text>
          <Title>{t(accepted ? 'scanFriendAccepted' : 'scanFriendDone')}</Title>
          <KangarooAvatar
            config={friend.avatar_config}
            imageUrl={friend.avatar_image_url}
            size={96}
            label={friend.name}
          />
          <Body style={{ color: C.muted, textAlign: 'center' }}>
            {t(accepted ? 'scanFriendAcceptedText' : 'scanFriendDoneText').replace('{name}', friend.name)}
          </Body>
        </View>
        <Button title={t('backToFriends')} onPress={() => router.back()} />
        <Button kind="secondary" title={t('scanAnother')} onPress={again} />
      </Screen>
    );
  }

  const busy = phase.kind === 'busy';
  const web = Platform.OS === 'web';

  return (
    <Screen>
      <BackHeader title={t('scanFriendTitle')} label={t('back')} onBack={() => router.back()} />

      {phase.kind === 'error' ? (
        <Card style={{ borderColor: C.danger }}>
          <Body style={{ color: C.danger }}>{t(errorKey(phase.code))}</Body>
          <Button kind="secondary" title={t('scanAgain')} onPress={again} />
        </Card>
      ) : null}

      {web ? (
        <Body style={{ color: C.muted }}>{t('scanFriendWeb')}</Body>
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
          <Body style={{ color: C.muted, textAlign: 'center' }}>
            {busy ? t('checking') : t('scanFriendHint')}
          </Body>
        </>
      )}

      <Card>
        <Label>{t('orTypeCode')}</Label>
        <TextInput
          value={typed}
          onChangeText={setTyped}
          placeholder={t('friendCodePlaceholder')}
          placeholderTextColor={C.muted}
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={12}
          returnKeyType="send"
          onSubmitEditing={() => void submit(typed)}
          style={styles.input}
        />
        <Button
          kind="secondary"
          title={busy ? t('checking') : t('send')}
          loading={busy}
          disabled={!typed.trim() || picking}
          onPress={() => void submit(typed)}
        />
        <Button
          kind="ghost"
          title={t('scanFriendGallery')}
          loading={picking}
          disabled={busy}
          onPress={() => void pickImage()}
        />
        <Body style={{ color: C.muted, fontSize: 13 }}>{t('scanFriendGalleryHint')}</Body>
      </Card>

      {picking ? <ActivityIndicator color={C.accent} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: S.sm },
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
