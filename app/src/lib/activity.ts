import { useEffect, useRef, useState } from 'react';
import { Pedometer } from 'expo-sensors';
import { Platform } from 'react-native';
import { lastWeightKg } from './api';
import { stepsKcal } from './nutrition';
import { pb, uid } from './pb';
import type { ActivityLog } from './types';

const filterFor = (date: string) => pb.filter('user = {:u} && date >= {:d} && date <= {:d}', { u: uid(), d: date });

export const activityRange = (from: string, to: string) => pb.collection('activity').getFullList<ActivityLog>({
  filter: pb.filter('user = {:u} && date >= {:a} && date <= {:b}', { u: uid(), a: from, b: to }), sort: 'date', fields: 'date,steps,kcal',
}).catch(() => [] as ActivityLog[]);

/** One record per user and day: update if it exists, otherwise create. */
export async function saveSteps(date: string, steps: number, source: 'manual' | 'device', fallbackKg: number) {
  const s = Math.max(0, Math.round(steps));
  const kcal = stepsKcal(s, await lastWeightKg(fallbackKg));
  const ex = await pb.collection('activity').getFirstListItem<ActivityLog>(filterFor(date)).catch(() => null);
  return ex ? pb.collection('activity').update<ActivityLog>(ex.id, { steps: s, kcal, source }) : pb.collection('activity').create<ActivityLog>({ user: uid(), date, steps: s, kcal, source });
}

/**
 * Live step count for today on native devices.
 * iOS can answer "steps since midnight" directly; Android cannot, so it counts from when the app starts watching and adds the stored baseline.
 * Returns null when unavailable (web, no sensor, permission denied).
 */
export function useDeviceSteps(active: boolean, baseline: number): number | null {
  const [steps, setSteps] = useState<number | null>(null);
  const base = useRef(baseline);
  base.current = baseline;
  useEffect(() => {
    if (!active || Platform.OS === 'web') return;
    let sub: { remove: () => void } | undefined;
    let dead = false;
    (async () => {
      try {
        if (!(await Pedometer.isAvailableAsync())) return;
        const perm = await Pedometer.requestPermissionsAsync();
        if (!perm.granted || dead) return;
        if (Platform.OS === 'ios') {
          const now = new Date(), start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
          const r = await Pedometer.getStepCountAsync(start, now);
          if (!dead) setSteps(r.steps);
        } else {
          const start = base.current; // fixed at subscribe time so saved values are not counted twice
          sub = Pedometer.watchStepCount((r) => { if (!dead) setSteps(start + r.steps); });
        }
      } catch { /* sensor unavailable: manual entry still works */ }
    })();
    return () => { dead = true; sub?.remove(); };
  }, [active]);
  return steps;
}
