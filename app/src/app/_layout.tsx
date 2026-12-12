import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { C } from '@/constants/theme';
import { SessionProvider, useSession } from '@/lib/session';

SplashScreen.preventAutoHideAsync();

function RootStack() {
  const { ready, user } = useSession();

  useEffect(() => {
    if (ready) SplashScreen.hide();
  }, [ready]);

  if (!ready) return null;

  // Fiecare grup e accesibil doar în starea lui; la schimbare, routerul duce singur omul la „/”,
  // iar index.tsx îl trimite unde trebuie.
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.bg } }}>
      <Stack.Screen name="index" />
      <Stack.Protected guard={!user}>
        <Stack.Screen name="login" />
      </Stack.Protected>
      <Stack.Protected guard={!!user}>
        <Stack.Screen name="avatar" />
        <Stack.Screen name="shop" />
      </Stack.Protected>
      <Stack.Protected guard={user?.role === 'fan'}>
        <Stack.Screen name="(fan)" />
        <Stack.Screen name="mission/[id]" />
        <Stack.Screen name="story" />
        <Stack.Screen name="scan" />
        <Stack.Screen name="friend-scan" />
        <Stack.Screen name="group/[id]" />
        <Stack.Screen name="group-new" />
      </Stack.Protected>
      <Stack.Protected guard={user?.role === 'partner'}>
        <Stack.Screen name="(partner)" />
        <Stack.Screen name="partner-mission/[id]" />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <SessionProvider>
      <StatusBar style="light" />
      <RootStack />
    </SessionProvider>
  );
}
