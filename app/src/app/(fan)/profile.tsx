import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';

import { ProfilePanel } from '@/components/profile-panel';
import { Screen, Title } from '@/components/ui';
import { useSession } from '@/lib/session';

export default function Profile() {
  const { t, refreshUser } = useSession();
  useFocusEffect(
    useCallback(() => {
      void refreshUser(); // bonusurile de grup se văd în puncte
    }, [refreshUser]),
  );
  return (
    <Screen>
      <Title>{t('profile')}</Title>
      <ProfilePanel />
    </Screen>
  );
}
