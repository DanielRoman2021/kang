import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router/js-tabs';
import type { ColorValue } from 'react-native';

import { C } from '@/constants/theme';
import { useSession } from '@/lib/session';

type IconName = React.ComponentProps<typeof Ionicons>['name'];
const icon = (name: IconName) =>
  function TabIcon({ color, size }: { color: ColorValue; size: number }) {
    return <Ionicons name={name} color={color as string} size={size} />;
  };

// Fața partenerului are propriul grup (cu layout), ca paza din layoutul rădăcină să se aplice întregului grup.
export default function PartnerTabs() {
  const { t } = useSession();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: C.accent2,
        tabBarInactiveTintColor: C.muted,
        tabBarStyle: { backgroundColor: C.card, borderTopColor: C.border },
        sceneStyle: { backgroundColor: C.bg },
      }}>
      <Tabs.Screen name="partner" options={{ title: t('partnerTabMissions'), tabBarIcon: icon('storefront') }} />
      <Tabs.Screen name="city" options={{ title: t('cityTabPartner'), tabBarIcon: icon('map') }} />
      <Tabs.Screen name="partner-profile" options={{ title: t('tabProfile'), tabBarIcon: icon('person-circle') }} />
    </Tabs>
  );
}
