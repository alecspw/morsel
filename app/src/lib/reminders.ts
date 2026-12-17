import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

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
    content: { title: 'Fast complete', body: 'You reached your fasting goal. Break it whenever you are ready.' },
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
      content: { title: 'Time for some water', body: 'A glass now keeps you on track.' },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour, minute: 0 },
    }));
  }
  await AsyncStorage.setItem(WATER_IDS, JSON.stringify(ids));
  return true;
}
