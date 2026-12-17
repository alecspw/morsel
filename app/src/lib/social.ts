import { tryT } from '../i18n';
import { pb, uid } from './pb';
import { todayKey } from './util';

// ---- programs (content lives in i18n: prog.<key>.<n> = "Title|Tip|Checklist")
export type ProgramState = { key: string; started: string };
export const PROGRAMS = [
  { key: 'start', days: 14, cycle: 14, icon: 'rocket-outline' },
  { key: 'protein', days: 21, cycle: 7, icon: 'barbell-outline' },
  { key: 'fasting', days: 7, cycle: 7, icon: 'timer-outline' },
  { key: 'mindful', days: 10, cycle: 10, icon: 'flower-outline' },
] as const;
export const programDef = (key: string) => PROGRAMS.find((p) => p.key === key);

export const programOf = (user: unknown): ProgramState | null => {
  const p = (user as { program?: ProgramState | null } | null)?.program;
  return p?.key && programDef(p.key) && p.started ? p : null;
};
export const setProgram = (p: ProgramState | null) => pb.collection('users').update(uid(), { program: p });
export const startProgram = (key: string) => setProgram({ key, started: todayKey() });

const dayMs = 86400000;
const midnight = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d).getTime(); };
/** 1-based day of the program for the given date (may exceed total once finished). */
export const dayNumber = (started: string, today = todayKey()) => Math.round((midnight(today) - midnight(started.slice(0, 10))) / dayMs) + 1;

export function programStep(key: string, day: number) {
  const def = programDef(key);
  if (!def) return null;
  const raw = tryT(`prog.${key}.${((day - 1) % def.cycle) + 1}`);
  if (!raw) return null;
  const [title, tip, check] = raw.split('|');
  return { title, tip, check: check || undefined };
}

// ---- challenges
export type Challenge = { id: string; key: string; kind: string; target: number; duration_days: number; points: number };
export type UserChallenge = { id: string; user: string; challenge: string; started: string; completed_at?: string; claimed?: boolean };

export const listChallenges = () => pb.collection('challenges').getFullList<Challenge & { collectionId: string }>({ sort: 'points' });
export const myChallenges = () => pb.collection('user_challenges').getFullList<UserChallenge>({ filter: pb.filter('user = {:u}', { u: uid() }) });
export const joinChallenge = (challenge: string) => pb.collection('user_challenges').create({ user: uid(), challenge, started: todayKey() });
export const challengeProgress = (id: string): Promise<{ progress: number; target: number; done: boolean }> => pb.send(`/api/morsel/challenges/${id}/progress`, { method: 'POST' });
export const claimChallenge = (id: string): Promise<{ total_points: number }> => pb.send(`/api/morsel/challenges/${id}/claim`, { method: 'POST' });

export function challengeText(c: Challenge) {
  const n = c.target;
  const title = tryT(`ch.${c.key}.title`) ?? tryT(`ch.kind.${c.kind}`, { n }) ?? tryT('ch.generic', { kind: c.kind, n })!;
  const desc = tryT(`ch.${c.key}.desc`, { n }) ?? tryT(`ch.kind.${c.kind}`, { n }) ?? title;
  return { title, desc };
}

// ---- friends
export type Share = { diary: boolean; weight: boolean; fasting: boolean; streak: boolean };
export type Friend = {
  id: string; name: string; status: 'pending' | 'accepted' | string; direction: 'incoming' | 'outgoing'; my_share?: Partial<Share>;
  summary?: { streak?: number; today_kcal_pct?: number; weight_change_30d?: number; active_fast?: { start: string; target_hours: number } };
};
export const friendCode = (user: unknown) => (user as { friend_code?: string } | null)?.friend_code ?? '';
export const listFriends = () => pb.send('/api/morsel/friends', { method: 'GET' }) as Promise<Friend[]>;
export const addFriend = (code: string) => pb.send('/api/morsel/friends/add', { method: 'POST', body: { code: code.trim() } });
export const acceptFriend = (id: string) => pb.send(`/api/morsel/friends/${id}/accept`, { method: 'POST' });
export const shareWith = (id: string, s: Share) => pb.send(`/api/morsel/friends/${id}/share`, { method: 'POST', body: s });
export const removeFriend = (id: string) => pb.send(`/api/morsel/friends/${id}`, { method: 'DELETE' });
