import { useRouter } from 'expo-router';
import { View } from 'react-native';

import { ServerPage } from '@/components/server-page';
import { BackHeader, Screen } from '@/components/ui';
import { R } from '@/constants/theme';
import { useSession } from '@/lib/session';

/**
 * Misiunea „Poveste din piesă”: fanul ascultă piesa și scrie ce îi aduce aminte.
 * Ecranul arată pagina de comentarii de pe server, cu contul fanului: de acolo vin numele, comentariile lui
 * și punctele misiunii (date de server când comentariul trece de cele două filtre). Clipul apare tot aici.
 */
export default function Story() {
  const { t, user, serverUrl } = useSession();
  const router = useRouter();
  if (!user) return null;
  const url = `${serverUrl.replace(/\/+$/, '')}/c?user_id=${user.id}`;

  return (
    <Screen scroll={false}>
      <BackHeader title={t('storyTitle')} label={t('back')} onBack={() => router.back()} />
      <View style={{ flex: 1, borderRadius: R.md, overflow: 'hidden' }}>
        <ServerPage url={url} />
      </View>
    </Screen>
  );
}
