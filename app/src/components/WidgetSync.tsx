import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';
import { dayData, fastsList } from '../lib/api';
import { pb } from '../lib/pb';
import { useSession } from '../lib/session';
import { todayKey } from '../lib/util';
import { updateWidgets } from '../lib/widgets';

/** Mount once under the session provider (e.g. in Gate in _layout): refreshes home-screen widgets every 5 min and on app focus. */
export function WidgetSync() {
  const { user } = useSession();
  const uid = user?.id;
  const goal = user?.calorie_goal;
  useEffect(() => {
    if (Platform.OS !== 'android' || !uid || !pb.authStore.isValid) return;
    let alive = true;
    const run = async () => {
      try {
        const [d, fasts] = await Promise.all([dayData(todayKey()), fastsList()]);
        const a = fasts.find((f) => !f.end);
        const burned = d.exercises.reduce((s, e) => s + e.kcal, 0);
        if (alive) await updateWidgets({ kcalEaten: d.entries.reduce((s, e) => s + e.kcal, 0), kcalGoal: goal ?? 2000, kcalBurned: burned, fast: a ? { start: a.start, targetHours: a.target_hours } : null });
      } catch { /* offline: keep the previous snapshot */ }
    };
    run();
    const i = setInterval(run, 5 * 60 * 1000);
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') run(); });
    return () => { alive = false; clearInterval(i); sub.remove(); };
  }, [uid, goal]);
  return null;
}
