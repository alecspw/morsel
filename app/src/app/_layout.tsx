import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { SessionProvider, useSession } from '../lib/session';
import { useTheme } from '../theme';

function Gate() {
  const t = useTheme();
  const { ready, user } = useSession();
  const seg = useSegments();
  const router = useRouter();
  const top = seg[0] as string | undefined;

  useEffect(() => {
    if (!ready) return;
    if (!user) { if (top !== 'login') router.replace('/login'); }
    else if (!user.onboarded) { if (top !== 'onboarding') router.replace('/onboarding'); }
    else if (top === 'login' || top === 'onboarding') router.replace('/');
  }, [ready, user, top, router]);

  if (!ready) return <View style={{ flex: 1, backgroundColor: t.bg, justifyContent: 'center' }}><ActivityIndicator color={t.primary} /></View>;
  const modal = { presentation: 'modal' as const };
  return (
    <>
      <StatusBar style={t.dark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerStyle: { backgroundColor: t.bg }, headerTintColor: t.text, headerShadowVisible: false, contentStyle: { backgroundColor: t.bg }, headerTitleStyle: { fontWeight: '700' } }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="login" options={{ headerShown: false }} />
        <Stack.Screen name="onboarding" options={{ headerShown: false, gestureEnabled: false }} />
        <Stack.Screen name="add-food" options={{ title: 'Add food', ...modal }} />
        <Stack.Screen name="amount" options={{ title: 'Amount' }} />
        <Stack.Screen name="exercise" options={{ title: 'Log exercise', ...modal }} />
        <Stack.Screen name="measure" options={{ title: 'Body measurements', ...modal }} />
        <Stack.Screen name="goals" options={{ title: 'Goals & macros' }} />
        <Stack.Screen name="grocery" options={{ title: 'Grocery list' }} />
        <Stack.Screen name="about" options={{ title: 'About' }} />
        <Stack.Screen name="recipe/[id]" options={{ title: 'Recipe' }} />
        <Stack.Screen name="recipe/edit" options={{ title: 'Recipe', ...modal }} />
      </Stack>
    </>
  );
}

export default function Root() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <SessionProvider><Gate /></SessionProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
