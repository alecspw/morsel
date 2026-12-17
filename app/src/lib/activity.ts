import { useEffect, useRef, useState } from 'react';
import { Pedometer } from 'expo-sensors';
import { Platform } from 'react-native';
import { lastWeightKg } from './api';
import { stepsKcal } from './nutrition';
import { healthEnabled, isAvailable, readStepsToday } from './health';
import { write } from './offline';
import { pb, uid } from './pb';
import type { ActivityLog } from './types';


export const activityRange = (from: string, to: string) => pb.collection('activity').getFullList<ActivityLog>({
  filter: pb.filter('user = {:u} && date >= {:a} && date <= {:b}', { u: uid(), a: from, b: to }), sort: 'date', fields: 'date,steps,kcal',
}).catch(() => [] as ActivityLog[]);

/** One record per user and day: update if it exists, otherwise create. */
export async function saveSteps(date: string, steps: number, source: 'manual' | 'device', fallbackKg: number) {
  const s = Math.max(0, Math.round(steps));
  const kcal = stepsKcal(s, await lastWeightKg(fallbackKg));
  return write({ kind: 'activity.upsert', body: { user: uid(), date, steps: s, kcal, source } });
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

/** Today's steps from the phone health store when the "Sync with phone health data" toggle is on. `on` is null until known. */
export function useHealthSteps(active: boolean): { on: boolean | null; steps: number | null } {
  const [s, setS] = useState<{ on: boolean | null; steps: number | null }>({ on: null, steps: null });
  useEffect(() => {
    if (!active) return;
    let dead = false;
    const pull = async () => {
      const on = (await healthEnabled()) && (await isAvailable());
      const steps = on ? await readStepsToday() : null;
      if (!dead) setS({ on: on && steps != null, steps });
    };
    pull();
    const h = setInterval(pull, 60_000);
    return () => { dead = true; clearInterval(h); };
  }, [active]);
  return s;
}
