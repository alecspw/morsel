// Pure write-queue logic (no React Native imports so it can be unit tested with tsx).

type Rec = Record<string, unknown>;
export type OpBody =
  | { kind: 'entry.create'; tempId: string; body: Rec }
  | { kind: 'entry.delete'; targetId: string }
  | { kind: 'water.create'; tempId: string; body: Rec }
  | { kind: 'water.delete'; targetId: string }
  | { kind: 'weight.create'; tempId: string; body: Rec }
  | { kind: 'activity.upsert'; body: Rec }
  | { kind: 'mood.upsert'; body: Rec }
  | { kind: 'body.create'; tempId: string; body: Rec }
  | { kind: 'body.delete'; targetId: string }
  | { kind: 'fast.create'; tempId: string; body: Rec }
  | { kind: 'fast.update'; targetId: string; body: Rec };
export type Op = OpBody & { id: string };
export type Queue = Op[];

export const TEMP = 'tmp_';
export const isTemp = (id: string) => id.startsWith(TEMP);
let n = 0;
export const newTempId = () => `${TEMP}${Date.now().toString(36)}${(n++).toString(36)}`;

/** PocketBase reports a failed connection as status 0 (an aborted request is not a network failure). */
export const isNetworkError = (e: unknown) => {
  const x = e as { status?: number; isAbort?: boolean } | null;
  return !!x && x.status === 0 && !x.isAbort;
};

const createKind = { 'entry.delete': 'entry.create', 'water.delete': 'water.create', 'body.delete': 'body.create' } as const;

/** Append an op, folding it into earlier queued ops where that is lossless. */
export function enqueue(q: Queue, op: Op): Queue {
  if (op.kind === 'entry.delete' || op.kind === 'water.delete' || op.kind === 'body.delete') {
    if (isTemp(op.targetId)) { // delete of something never sent: cancel both
      const kind = createKind[op.kind];
      return q.filter((o) => !('tempId' in o && o.kind === kind && o.tempId === op.targetId));
    }
  }
  if (op.kind === 'fast.update' && isTemp(op.targetId)) {
    return q.map((o) => (o.kind === 'fast.create' && o.tempId === op.targetId ? { ...o, body: { ...o.body, ...op.body } } : o));
  }
  if (op.kind === 'activity.upsert') { // last write wins per day
    return [...q.filter((o) => !(o.kind === 'activity.upsert' && o.body.date === op.body.date)), op];
  }
  if (op.kind === 'mood.upsert') { // one server row per user+date, so keep a single queued write per date (last wins)
    return [...q.filter((o) => !(o.kind === 'mood.upsert' && o.body.date === op.body.date)), op];
  }
  return [...q, op];
}

/** After a queued create succeeded, point later ops at the real id. */
export function resolveTemp(q: Queue, tempId: string, realId: string): Queue {
  return q.map((o) => ('targetId' in o && o.targetId === tempId ? { ...o, targetId: realId } : o));
}

const asRec = <T>(tempId: string, body: Rec) => ({ id: tempId, ...body } as unknown as T);

/** Server items with queued creates/deletes applied, so the UI shows optimistic state. */
export function overlayList<T extends { id: string }>(items: T[], q: Queue, create: OpBody['kind'], del: OpBody['kind'] | null, keep: (b: Rec) => boolean = () => true): T[] {
  const gone = new Set(del ? q.flatMap((o) => (o.kind === del && 'targetId' in o ? [o.targetId] : [])) : []);
  const added = q.flatMap((o) => (o.kind === create && 'tempId' in o && keep(o.body) ? [asRec<T>(o.tempId, o.body)] : []));
  return [...items.filter((i) => !gone.has(i.id)), ...added];
}

export function overlayActivity<T>(act: T | null, q: Queue, date: string): T | null {
  const op = [...q].reverse().find((o) => o.kind === 'activity.upsert' && String(o.body.date).slice(0, 10) === date);
  return op && op.kind === 'activity.upsert' ? ({ ...(act ?? {}), id: (act as { id?: string } | null)?.id ?? 'tmp_activity', ...op.body } as T) : act;
}

export function overlayFasts<T extends { id: string }>(items: T[], q: Queue): T[] {
  const upd = q.filter((o): o is Extract<Op, { kind: 'fast.update' }> => o.kind === 'fast.update');
  const merged = items.map((f) => upd.reduce((a, o) => (o.targetId === a.id ? { ...a, ...o.body } : a), f));
  const added = q.flatMap((o) => (o.kind === 'fast.create' ? [asRec<T>(o.tempId, o.body)] : []));
  return [...added.reverse(), ...merged];
}

export function overlayMood<T>(mood: T | null, q: Queue, date: string): T | null {
  const op = [...q].reverse().find((o) => o.kind === 'mood.upsert' && String(o.body.date).slice(0, 10) === date);
  return op && op.kind === 'mood.upsert' ? ({ ...(mood ?? {}), id: (mood as { id?: string } | null)?.id ?? 'tmp_mood', ...op.body } as T) : mood;
}
