import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

// Native health stores (Android Health Connect, iOS HealthKit) need a dev/production build.
// The libraries are required lazily inside try/catch so Expo Go and web simply report "unavailable".
/* eslint-disable @typescript-eslint/no-explicit-any */
let hc: any;
let hk: any;
function lib(): any {
  try {
    if (Platform.OS === 'android') return (hc ??= require('react-native-health-connect'));
    if (Platform.OS === 'ios') return (hk ??= require('@kingstinct/react-native-healthkit'));
  } catch { /* module not linked in this binary */ }
  return null;
}

const KEY = 'morsel.health.enabled';
export const healthEnabled = async () => (await AsyncStorage.getItem(KEY)) === '1';
export const setHealthEnabled = (on: boolean) => AsyncStorage.setItem(KEY, on ? '1' : '0');

const startOfDay = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };

export async function isAvailable(): Promise<boolean> {
  const l = lib();
  if (!l) return false;
  try {
    if (Platform.OS === 'android') return (await l.getSdkStatus()) === l.SdkAvailabilityStatus.SDK_AVAILABLE && (await l.initialize());
    return !!(await l.isHealthDataAvailable());
  } catch { return false; }
}

export async function requestPermissions(): Promise<boolean> {
  const l = lib();
  if (!l || !(await isAvailable())) return false;
  try {
    if (Platform.OS === 'android') {
      const got = await l.requestPermission([
        { accessType: 'read', recordType: 'Steps' }, { accessType: 'read', recordType: 'Weight' }, { accessType: 'write', recordType: 'Weight' },
      ]);
      return got.some((p: any) => p.recordType === 'Steps' || p.recordType === 'Weight');
    }
    return !!(await l.requestAuthorization({
      toRead: ['HKQuantityTypeIdentifierStepCount', 'HKQuantityTypeIdentifierBodyMass'], toShare: ['HKQuantityTypeIdentifierBodyMass'],
    }));
  } catch { return false; }
}

/** Steps since local midnight, or null when unavailable / not permitted. */
export async function readStepsToday(): Promise<number | null> {
  const l = lib();
  if (!l || !(await isAvailable())) return null;
  try {
    const from = startOfDay(), to = new Date();
    if (Platform.OS === 'android') {
      const r = await l.aggregateRecord({ recordType: 'Steps', timeRangeFilter: { operator: 'between', startTime: from.toISOString(), endTime: to.toISOString() } });
      return Math.round(r.COUNT_TOTAL ?? 0);
    }
    const r = await l.queryStatisticsForQuantity('HKQuantityTypeIdentifierStepCount', ['cumulativeSum'], { filter: { date: { startDate: from, endDate: to } }, unit: 'count' });
    return Math.round(r?.sumQuantity?.quantity ?? 0);
  } catch { return null; }
}

/** Most recent weight sample in the last year. */
export async function readLatestWeight(): Promise<{ kg: number; at: Date } | null> {
  const l = lib();
  if (!l || !(await isAvailable())) return null;
  try {
    if (Platform.OS === 'android') {
      const to = new Date(), from = new Date(to.getTime() - 365 * 864e5);
      const r = await l.readRecords('Weight', { timeRangeFilter: { operator: 'between', startTime: from.toISOString(), endTime: to.toISOString() }, ascendingOrder: false, pageSize: 1 });
      const x = r.records?.[0];
      return x ? { kg: x.weight.inKilograms ?? x.weight.value, at: new Date(x.time) } : null;
    }
    const s = await l.getMostRecentQuantitySample('HKQuantityTypeIdentifierBodyMass', 'kg');
    return s ? { kg: s.quantity, at: new Date(s.startDate) } : null;
  } catch { return null; }
}

export async function writeWeight(kg: number): Promise<boolean> {
  const l = lib();
  if (!l || !(await isAvailable())) return false;
  try {
    const now = new Date();
    if (Platform.OS === 'android') await l.insertRecords([{ recordType: 'Weight', weight: { value: kg, unit: 'kilograms' }, time: now.toISOString() }]);
    else await l.saveQuantitySample('HKQuantityTypeIdentifierBodyMass', 'kg', kg, now, now);
    return true;
  } catch { return false; }
}

/** Optional: not implemented, nutrition export to health stores is outside this release. */
export async function writeNutrition(_entry?: unknown): Promise<boolean> { return false; }
