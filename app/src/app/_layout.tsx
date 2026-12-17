import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { setLang, useT } from '../i18n';
import { OfflineBanner } from '../components/OfflineBanner';
import { useOfflineSync } from '../lib/offline';
import { scheduleMealReminders } from '../lib/reminders';
import { WidgetSync } from '../components/WidgetSync';
import { SessionProvider, useSession } from '../lib/session';
import { useTheme } from '../theme';

function Gate() {
  const th = useTheme();
  const t = useT();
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

  useOfflineSync(user?.id);
  useEffect(() => { setLang(user?.language); }, [user?.language]);
  // Keep this device's local meal notifications in sync with the account setting.
  const mealSig = JSON.stringify(user?.meal_reminders ?? {});
  useEffect(() => {
    if (user && mealSig !== '{}') scheduleMealReminders(JSON.parse(mealSig)).catch(() => {});
  }, [user, mealSig]);

  if (!ready) return <View style={{ flex: 1, backgroundColor: th.bg, justifyContent: 'center' }}><ActivityIndicator color={th.primary} /></View>;
  const modal = { presentation: 'modal' as const };
  return (
    <View style={{ flex: 1 }}>
      <StatusBar style={th.dark ? 'light' : 'dark'} />
      {user?.onboarded ? <WidgetSync /> : null}
      <Stack screenOptions={{ headerStyle: { backgroundColor: th.bg }, headerTintColor: th.text, headerShadowVisible: false, contentStyle: { backgroundColor: th.bg }, headerTitleStyle: { fontWeight: '700' } }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="login" options={{ headerShown: false }} />
        <Stack.Screen name="onboarding" options={{ headerShown: false, gestureEnabled: false }} />
        <Stack.Screen name="add-food" options={{ title: t('screen.addFood'), ...modal }} />
        <Stack.Screen name="amount" options={{ title: t('screen.amount') }} />
        <Stack.Screen name="exercise" options={{ title: t('screen.exercise'), ...modal }} />
        <Stack.Screen name="measure" options={{ title: t('screen.measure'), ...modal }} />
        <Stack.Screen name="goals" options={{ title: t('screen.goals') }} />
        <Stack.Screen name="grocery" options={{ title: t('screen.grocery') }} />
        <Stack.Screen name="nutrients" options={{ title: t('screen.nutrients') }} />
        <Stack.Screen name="planner" options={{ title: t('screen.planner') }} />
        <Stack.Screen name="plan-add" options={{ title: t('screen.planAdd'), ...modal }} />
        <Stack.Screen name="saved-meals" options={{ title: t('screen.savedMeals') }} />
        <Stack.Screen name="household" options={{ title: t('screen.household') }} />
        <Stack.Screen name="import" options={{ title: t('screen.import') }} />
        <Stack.Screen name="ideas" options={{ title: t('screen.ideas') }} />
        <Stack.Screen name="calendar" options={{ title: t('screen.calendar') }} />
        <Stack.Screen name="body-values" options={{ title: t('screen.bodyValues') }} />
        <Stack.Screen name="about" options={{ title: t('screen.about') }} />
        <Stack.Screen name="recipe/[id]" options={{ title: t('screen.recipe') }} />
        <Stack.Screen name="recipe/edit" options={{ title: t('screen.recipe'), ...modal }} />
      </Stack>
      <OfflineBanner />
    </View>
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
