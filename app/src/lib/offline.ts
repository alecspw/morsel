import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import { useEffect, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { pb, uid } from './pb';
import { enqueue, isNetworkError, newTempId, resolveTemp, type Op, type OpBody, type Queue } from './queue';

export { isNetworkError, newTempId };
type NewOp = OpBody extends infer U ? (U extends OpBody ? U : never) : never;

type State = { online: boolean; pending: number; stale: boolean; tick: number };
let state: State = { online: true, pending: 0, stale: false, tick: 0 };
let queue: Queue = [];
let owner = '';
let flushing = false;
const subs = new Set<() => void>();
const set = (p: Partial<State>) => { state = { ...state, ...p }; subs.forEach((f) => f()); };
export const useOffline = () => useSyncExternalStore((cb) => { subs.add(cb); return () => { subs.delete(cb); }; }, () => state);
export const getQueue = () => queue;

const qKey = () => `morsel.queue.${owner}`;
const persist = () => AsyncStorage.setItem(qKey(), JSON.stringify(queue)).catch(() => {});
const setQueue = (q: Queue) => { queue = q; set({ pending: q.length }); return persist(); };

// ---- read cache
const cKey = (k: string) => `morsel.cache.${uid()}.${k}`;
/** Fetch and remember the result; on a network failure serve the last saved copy (and flag it as stale). */
export async function cached<T>(key: string, fn: () => Promise<T>): Promise<T> {
  try {
    const v = await fn();
    AsyncStorage.setItem(cKey(key), JSON.stringify(v)).catch(() => {});
    if (state.stale) set({ stale: false });
    return v;
  } catch (e) {
    if (!isNetworkError(e)) throw e;
    const raw = await AsyncStorage.getItem(cKey(key)).catch(() => null);
    if (raw == null) throw e;
    set({ stale: true });
    return JSON.parse(raw) as T;
  }
}

// ---- write queue
async function exec(op: Op): Promise<string | undefined> {
  switch (op.kind) {
    case 'entry.create': return (await pb.collection('diary_entries').create(op.body)).id;
    case 'entry.delete': await pb.collection('diary_entries').delete(op.targetId); return;
    case 'water.create': return (await pb.collection('water_logs').create(op.body)).id;
    case 'water.delete': await pb.collection('water_logs').delete(op.targetId); return;
    case 'weight.create': return (await pb.collection('weights').create(op.body)).id;
    case 'fast.create': return (await pb.collection('fasts').create(op.body)).id;
    case 'fast.update': await pb.collection('fasts').update(op.targetId, op.body); return;
    case 'body.create': return (await pb.collection('body_values').create(op.body)).id;
    case 'body.delete': await pb.collection('body_values').delete(op.targetId); return;
    case 'mood.upsert': { // unique per user+date: look up first so a replay updates instead of duplicating
      const f = pb.filter('user = {:u} && date >= {:d} && date <= {:d}', { u: uid(), d: String(op.body.date).slice(0, 10) });
      const ex = await pb.collection('mood_logs').getFirstListItem(f).catch((e) => { if (isNetworkError(e)) throw e; return null; });
      return (ex ? await pb.collection('mood_logs').update(ex.id, op.body) : await pb.collection('mood_logs').create(op.body)).id;
    }
    case 'activity.upsert': {
      const f = pb.filter('user = {:u} && date >= {:d} && date <= {:d}', { u: uid(), d: String(op.body.date).slice(0, 10) });
      const ex = await pb.collection('activity').getFirstListItem(f).catch((e) => { if (isNetworkError(e)) throw e; return null; });
      return (ex ? await pb.collection('activity').update(ex.id, op.body) : await pb.collection('activity').create(op.body)).id;
    }
  }
}

/** Replay queued writes in order; stops at the first network failure, drops writes the server rejects. */
export async function flush() {
  if (flushing || !owner) return;
  flushing = true;
  try {
    while (queue.length) {
      const op = queue[0];
      try {
        const id = await exec(op);
        await setQueue('tempId' in op && id ? resolveTemp(queue.slice(1), op.tempId, id) : queue.slice(1));
      } catch (e) {
        if (isNetworkError(e)) break;
        await setQueue(queue.slice(1));
      }
    }
  } finally { flushing = false; set({ tick: state.tick + 1 }); }
}

/** Send a write now, or queue it when offline / when older writes are still waiting. */
export async function write(op: NewOp): Promise<void> {
  const full = { ...op, id: newTempId() } as Op;
  if (queue.length || !state.online) { await setQueue(enqueue(queue, full)); if (state.online) flush(); return; }
  try { await exec(full); } catch (e) {
    if (!isNetworkError(e)) throw e;
    await setQueue(enqueue(queue, full));
  }
}

/** Mount once under the session: loads the queue for the user and flushes on reconnect and app focus. */
export function useOfflineSync(userId?: string) {
  useEffect(() => {
    if (!userId) return;
    owner = userId;
    let dead = false;
    AsyncStorage.getItem(qKey()).then((raw) => {
      if (dead) return;
      if (raw) try { queue = JSON.parse(raw); } catch { queue = []; }
      set({ pending: queue.length });
      flush();
    });
    const net = NetInfo.addEventListener((s) => {
      const online = s.isConnected !== false && s.isInternetReachable !== false;
      set({ online });
      if (online) flush();
    });
    const app = AppState.addEventListener('change', (a) => { if (a === 'active') flush(); });
    return () => { dead = true; net(); app.remove(); owner = ''; queue = []; set({ pending: 0, stale: false }); };
  }, [userId]);
}
