import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Text, View } from 'react-native';

import { CityMap } from '@/components/city-map';
import { Body, Button, Card, Progress, Screen, SmallButton, Title } from '@/components/ui';
import { C, R } from '@/constants/theme';
import { api, errorCode, type City } from '@/lib/api';
import type { StringKey } from '@/lib/i18n';
import { useSession } from '@/lib/session';

const REFRESH_MS = 5000;

/**
 * Fața partenerului: misiunea de oraș. Partenerul care o deține vede toate punctele și progresul
 * și, de la prag în sus, declanșează forma. Fanii văd doar punctul lor.
 */
export default function PartnerCity() {
  const { t, lang, user, serverUrl } = useSession();
  const [city, setCity] = useState<City | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ key: StringKey; error?: boolean } | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const userId = user?.id;

  const load = useCallback(
    () => api<City>(serverUrl, `/api/city?user_id=${userId}`),
    [serverUrl, userId],
  );

  useFocusEffect(
    useCallback(() => {
      if (!userId) return;
      let cancelled = false;
      const tick = () =>
        load().then(
          (c) => {
            if (cancelled) return;
            setCity(c);
            setFailed(false);
          },
          () => !cancelled && setFailed(true),
        );
      void tick();
      const timer = setInterval(tick, REFRESH_MS);
      return () => {
        cancelled = true;
        clearInterval(timer);
      };
    }, [load, userId]),
  );

  if (!user) return null;

  /** O acțiune a partenerului pe serverul hărții; după ea recitim starea și reîmprospătăm harta. */
  async function act(path: string, done: StringKey | null) {
    if (!user) return;
    setBusy(true);
    setNote(null);
    try {
      await api(serverUrl, path, { method: 'POST', body: { user_id: user.id } });
      setCity(await load());
      setRefreshKey((k) => k + 1);
      setNote(done ? { key: done } : null);
    } catch (e) {
      const code = errorCode(e);
      setNote({ key: code === 'below_threshold' ? 'cityTriggerWait' : code === 'already_owned' ? 'cityOwnedByOther' : 'errorServer', error: true });
    } finally {
      setBusy(false);
    }
  }

  const mapUrl = `${serverUrl.replace(/\/+$/, '')}/city/map?mode=embed&lang=${lang}&user_id=${user.id}`;
  const ready = city !== null && city.lit >= city.threshold;

  return (
    <Screen scroll={false}>
      <Title style={{ color: C.accent2 }}>{city ? city.title[lang] : t('cityOwnerTitle')}</Title>

      {failed && !city ? <Body style={{ color: C.danger }}>{t('errorServer')}</Body> : null}

      {city && !city.is_owner ? (
        <Card>
          {city.can_claim ? (
            <>
              <Body>{t('cityClaimHint')}</Body>
              <Button
                title={t('cityClaim')}
                loading={busy}
                onPress={() => void act('/api/city/claim', null)}
              />
            </>
          ) : (
            <Body>{t('cityOwnedByOther')}</Body>
          )}
          {note ? <Body style={{ color: note.error ? C.danger : C.muted }}>{t(note.key)}</Body> : null}
        </Card>
      ) : null}

      {city?.is_owner ? (
        <>
          <View style={{ flex: 1, borderRadius: R.md, borderWidth: 1, borderColor: C.border, overflow: 'hidden' }}>
            <CityMap url={mapUrl} refreshKey={refreshKey} />
          </View>
          <Card>
            <Text style={{ color: C.text, fontSize: 20, fontWeight: '900' }}>
              {t('cityProgress').replace('{lit}', String(city.lit)).replace('{total}', String(city.total))}
            </Text>
            <Progress value={city.lit} max={city.threshold} />
            <Body style={{ color: C.muted, fontSize: 13 }}>
              {t('cityThresholdLine')
                .replace('{threshold}', String(city.threshold))
                .replace('{lit}', String(city.lit))}
            </Body>
            {city.reveal?.two_step && !city.reveal.final_at ? (
              <Button
                title={t('cityFinal')}
                loading={busy}
                onPress={() => void act('/api/city/owner/final', 'cityFinalDone')}
              />
            ) : (
              <Button
                title={t('cityTrigger')}
                loading={busy}
                disabled={!ready}
                onPress={() => void act('/api/city/owner/reveal', 'cityTriggered')}
              />
            )}
            {ready ? null : (
              <Body style={{ color: C.muted, fontSize: 13 }}>
                {t('cityTriggerWait').replace('{threshold}', String(city.threshold))}
              </Body>
            )}
            <SmallButton
              title={t('cityClear')}
              color={C.muted}
              disabled={busy}
              onPress={() => void act('/api/city/owner/clear', 'cityCleared')}
            />
            {note ? <Body style={{ color: note.error ? C.danger : C.muted, fontSize: 14 }}>{t(note.key)}</Body> : null}
          </Card>
        </>
      ) : null}
    </Screen>
  );
}
