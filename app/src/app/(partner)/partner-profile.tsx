import { ProfilePanel } from '@/components/profile-panel';
import { Screen, Title } from '@/components/ui';
import { C } from '@/constants/theme';
import { useSession } from '@/lib/session';

export default function PartnerProfile() {
  const { t } = useSession();
  return (
    <Screen>
      <Title style={{ color: C.accent2 }}>{t('profile')}</Title>
      <ProfilePanel />
    </Screen>
  );
}
