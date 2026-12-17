import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { t } from '../i18n';
import { MEALS, mealLabel, type MealReminders } from './types';
import { normTime } from './nutrition';

// Local notifications only; there is no push service involved. Not available on web.
const ok = Platform.OS !== 'web';
const FAST_ID = 'morsel.fastNotif';
const WATER_IDS = 'morsel.waterNotifs';
export const PREFS = 'morsel.prefs';

export type Prefs = { fastAlert: boolean; waterAlert: boolean };
export async function getPrefs(): Promise<Prefs> {
  const raw = await AsyncStorage.getItem(PREFS);
  return { fastAlert: true, waterAlert: false, ...(raw ? JSON.parse(raw) : {}) };
}
export async function setPrefs(p: Prefs) { await AsyncStorage.setItem(PREFS, JSON.stringify(p)); }

async function allowed() {
  if (!ok) return false;
  const cur = await Notifications.getPermissionsAsync();
  if (cur.granted) return true;
  return (await Notifications.requestPermissionsAsync()).granted;
}

if (ok) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldPlaySound: false, shouldSetBadge: false, shouldShowBanner: true, shouldShowList: true }),
  });
}

export async function cancelFastReminder() {
  if (!ok) return;
  const id = await AsyncStorage.getItem(FAST_ID);
  if (id) { await Notifications.cancelScheduledNotificationAsync(id).catch(() => {}); await AsyncStorage.removeItem(FAST_ID); }
}
export async function scheduleFastReminder(at: Date) {
  await cancelFastReminder();
  if (!ok || at.getTime() <= Date.now() || !(await getPrefs()).fastAlert || !(await allowed())) return;
  const id = await Notifications.scheduleNotificationAsync({
    content: { title: t('fasting.doneTitle'), body: t('fasting.doneBody') },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at },
  });
  await AsyncStorage.setItem(FAST_ID, id);
}

export async function setWaterReminders(on: boolean): Promise<boolean> {
  if (!ok) return false;
  const old: string[] = JSON.parse((await AsyncStorage.getItem(WATER_IDS)) ?? '[]');
  await Promise.all(old.map((i) => Notifications.cancelScheduledNotificationAsync(i).catch(() => {})));
  await AsyncStorage.removeItem(WATER_IDS);
  if (!on) return true;
  if (!(await allowed())) return false;
  const ids: string[] = [];
  for (const hour of [10, 12, 14, 16, 18, 20]) {
    ids.push(await Notifications.scheduleNotificationAsync({
      content: { title: t('notif.water'), body: t('notif.waterBody') },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour, minute: 0 },
    }));
  }
  await AsyncStorage.setItem(WATER_IDS, JSON.stringify(ids));
  return true;
}

const MEAL_IDS = 'morsel.mealNotifs';
let mealSig = '';
/** Replace all daily meal reminders with the given set. Returns false when notification permission is missing. */
export async function scheduleMealReminders(r: MealReminders | null | undefined): Promise<boolean> {
  if (!ok) return false;
  const want = MEALS.filter((m) => r?.[m.key] && normTime(r[m.key]!));
  const sig = JSON.stringify([want.map((m) => [m.key, r![m.key]]), t('notif.mealBody', { meal: '' })]);
  if (sig === mealSig) return true;
  const old: string[] = JSON.parse((await AsyncStorage.getItem(MEAL_IDS)) ?? '[]');
  await Promise.all(old.map((i) => Notifications.cancelScheduledNotificationAsync(i).catch(() => {})));
  await AsyncStorage.removeItem(MEAL_IDS);
  if (!want.length) { mealSig = sig; return true; }
  if (!(await allowed())) return false;
  const ids: string[] = [];
  for (const m of want) {
    const [hour, minute] = normTime(r![m.key]!)!.split(':').map(Number);
    ids.push(await Notifications.scheduleNotificationAsync({
      content: { title: mealLabel(m.key), body: t('notif.mealBody', { meal: mealLabel(m.key) }) },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour, minute },
    }));
  }
  await AsyncStorage.setItem(MEAL_IDS, JSON.stringify(ids));
  mealSig = sig;
  return true;
}
