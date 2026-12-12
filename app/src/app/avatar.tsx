import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';

import { KangarooAvatar } from '@/components/kangaroo';
import { BackHeader, Body, Button, Card, Chip, Label, Row, Screen } from '@/components/ui';
import { C, S } from '@/constants/theme';
import {
  api,
  errorCode,
  type AvatarCategory,
  type AvatarItem,
  type AvatarState,
} from '@/lib/api';
import { AVATAR_CATEGORIES, REQUIRED_CATEGORIES } from '@/lib/avatar';
import type { StringKey } from '@/lib/i18n';
import { errorKey } from '@/lib/missions';
import { useSession } from '@/lib/session';

export default function AvatarScreen() {
  const { t, lang, user, serverUrl, refreshUser } = useSession();
  const router = useRouter();
  const [state, setState] = useState<AvatarState | null>(null);
  const [tab, setTab] = useState<AvatarCategory>('fur');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<StringKey | null>(null);
  const shuffling = useRef(false);
  const userId = user?.id;
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/profile'));

  const load = useCallback(async () => {
    if (!userId) return;
    try {
      setState(await api<AvatarState>(serverUrl, `/api/avatar/${userId}`));
      setError(null);
    } catch {
      setError('errorServer');
    }
  }, [serverUrl, userId]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  async function choose(item: AvatarItem | null) {
    if (!userId || !state) return;
    if (item && !item.owned) {
      router.push(`/shop?category=${item.category}`);
      return;
    }
    // Apăsarea pe lucrul purtat îl scoate (în afară de blăniță și expresie, care trebuie să existe).
    const itemId =
      item && item.equipped && !REQUIRED_CATEGORIES.includes(item.category)
        ? null
        : (item?.id ?? null);
    setBusy(itemId ?? `none-${tab}`);
    setError(null);
    try {
      const next = await api<AvatarState>(serverUrl, `/api/avatar/${userId}/equip`, {
        method: 'POST',
        body: { category: item?.category ?? tab, item_id: itemId },
      });
      setState(next);
      void refreshUser();
    } catch (e) {
      setError(errorKey(errorCode(e)));
    } finally {
      setBusy(null);
    }
  }

  /** Îmbracă la întâmplare cangurul cu lucruri pe care omul le are. */
  async function shuffle() {
    if (!userId || shuffling.current) return;
    // Fără stare de „se încarcă”: butonul rămâne apăsabil, ca ținutele să se schimbe repede.
    shuffling.current = true;
    setError(null);
    try {
      setState(
        await api<AvatarState>(serverUrl, `/api/avatar/${userId}/shuffle`, { method: 'POST' }),
      );
      void refreshUser();
    } catch (e) {
      setError(errorKey(errorCode(e)));
    } finally {
      shuffling.current = false;
    }
  }

  const items = state?.items.filter((item) => item.category === tab) ?? [];

  return (
    <Screen>
      <BackHeader title={t('avatarTitle')} label={t('back')} onBack={goBack} />

      {error ? <Body style={{ color: C.danger }}>{t(error)}</Body> : null}
      {!state ? <ActivityIndicator color={C.accent} /> : null}

      {state && user ? (
        <>
          <Card style={{ alignItems: 'center' }}>
            <KangarooAvatar
              config={state.config}
              imageUrl={user.avatar_image_url}
              size={220}
              label={user.name}
            />
            <Body style={{ color: C.muted, textAlign: 'center' }}>{t('avatarHint')}</Body>
            <Button
              title={`🎲 ${t('shuffle')}`}
              onPress={() => void shuffle()}
            />
          </Card>

          <Row>
            {AVATAR_CATEGORIES.map((category) => (
              <Chip
                key={category.id}
                label={t(category.label)}
                selected={tab === category.id}
                onPress={() => setTab(category.id)}
              />
            ))}
          </Row>

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: S.sm }}>
            {!REQUIRED_CATEGORIES.includes(tab) ? (
              <ItemCard
                selected={state.config[tab] === null}
                title={t('noItem')}
                subtitle={t('unequip')}
                busy={busy === `none-${tab}`}
                preview={<KangarooAvatar config={{ ...state.config, [tab]: null }} size={62} />}
                onPress={() => void choose(null)}
              />
            ) : null}
            {items.map((item) => (
              <ItemCard
                key={item.id}
                selected={item.equipped}
                locked={!item.owned}
                title={item.name[lang]}
                subtitle={
                  !item.owned
                    ? `${item.price} ${t('points')}`
                    : item.equipped
                      ? t('itemEquipped')
                      : item.price === 0
                        ? t('itemFree')
                        : t('itemOwned')
                }
                busy={busy === item.id}
                preview={
                  <KangarooAvatar config={{ ...state.config, [tab]: item.id }} size={62} />
                }
                onPress={() => void choose(item)}
              />
            ))}
          </View>

          <Button kind="secondary" title={t('shop')} onPress={() => router.push('/shop')} />

          <Card style={{ opacity: 0.75 }}>
            <Label>{t('avatarAiSoonTitle')}</Label>
            <Body style={{ color: C.muted, fontSize: 14 }}>{t('avatarAiSoonText')}</Body>
          </Card>
        </>
      ) : null}
    </Screen>
  );
}

function ItemCard({
  selected,
  locked,
  title,
  subtitle,
  busy,
  preview,
  onPress,
}: {
  selected: boolean;
  locked?: boolean;
  title: string;
  subtitle: string;
  busy: boolean;
  preview: React.ReactNode;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        {
          flexBasis: '47%',
          flexGrow: 1,
          backgroundColor: C.card,
          borderColor: selected ? C.accent : C.border,
          borderWidth: selected ? 2 : 1,
          borderRadius: 16,
          padding: S.sm,
          alignItems: 'center',
          gap: 2,
        },
        (pressed || busy) && { opacity: 0.6 },
      ]}>
      {preview}
      <Text style={{ color: C.text, fontWeight: '700', textAlign: 'center' }} numberOfLines={1}>
        {title}
      </Text>
      <Text style={{ color: locked ? C.muted : C.accent, fontSize: 12, fontWeight: '600' }}>
        {subtitle}
      </Text>
      {busy ? <ActivityIndicator color={C.accent} /> : null}
      {!busy && locked ? <Ionicons name="lock-closed" size={14} color={C.muted} /> : null}
      {!busy && selected ? <Ionicons name="checkmark-circle" size={16} color={C.accent} /> : null}
    </Pressable>
  );
}
