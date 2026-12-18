import { registerGlobals } from '@livekit/react-native';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { AuthProvider, useAuth } from '@/lib/auth';
import { assertConfigured } from '@/lib/config';
import { I18nProvider } from '@/lib/i18n';
import { colors } from '@/theme';

// WebRTC globals for LiveKit — must run before any room is created.
registerGlobals();
assertConfigured();
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  return (
    <I18nProvider>
      <AuthProvider>
        <Navigator />
      </AuthProvider>
    </I18nProvider>
  );
}

function Navigator() {
  const { ready } = useAuth();

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  return (
    <>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="welcome" />
        <Stack.Screen name="sign-in" />
        <Stack.Screen name="verify" options={{ presentation: 'modal' }} />
        <Stack.Screen name="broadcast" options={{ gestureEnabled: false }} />
        <Stack.Screen name="about" />
      </Stack>
    </>
  );
}
