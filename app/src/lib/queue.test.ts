import test from 'node:test';
import assert from 'node:assert/strict';
import { enqueue, isNetworkError, newTempId, overlayActivity, overlayFasts, overlayList, overlayMood, resolveTemp, type Op, type Queue } from './queue';

const create = (tempId: string, body = {}): Op => ({ id: 'o' + tempId, kind: 'entry.create', tempId, body });

test('delete of a queued create cancels both', () => {
  const t = newTempId();
  let q: Queue = enqueue([], create(t));
  q = enqueue(q, { id: 'd', kind: 'entry.delete', targetId: t });
  assert.equal(q.length, 0);
});

test('delete of a real id is queued, and temp ids resolve for later ops', () => {
  let q = enqueue([], { id: 'd', kind: 'entry.delete', targetId: 'real1' });
  assert.equal(q.length, 1);
  const t = newTempId();
  q = enqueue(q, { id: 'f', kind: 'fast.create', tempId: t, body: { start: 's' } });
  const ordered = [...q, { id: 'u', kind: 'fast.update', targetId: t, body: {} } as Op];
  const r = resolveTemp(ordered, t, 'R');
  assert.equal((r[2] as { targetId: string }).targetId, 'R');
});

test('fast stop folds into a queued fast start', () => {
  const t = newTempId();
  let q = enqueue([], { id: 'f', kind: 'fast.create', tempId: t, body: { start: 's' } });
  q = enqueue(q, { id: 'u', kind: 'fast.update', targetId: t, body: { end: 'e' } });
  assert.equal(q.length, 1);
  assert.deepEqual((q[0] as { body: object }).body, { start: 's', end: 'e' });
});

test('activity upsert is last-write-wins per day', () => {
  let q = enqueue([], { id: 'a', kind: 'activity.upsert', body: { date: '2026-01-01', steps: 1 } });
  q = enqueue(q, { id: 'b', kind: 'activity.upsert', body: { date: '2026-01-02', steps: 5 } });
  q = enqueue(q, { id: 'c', kind: 'activity.upsert', body: { date: '2026-01-01', steps: 9 } });
  assert.equal(q.length, 2);
  assert.equal(overlayActivity(null, q, '2026-01-01')?.['steps' as never], 9);
});

test('overlays add queued creates and hide queued deletes', () => {
  const q: Queue = [create('tmp_x', { date: 'd1', name: 'n' }), { id: 'd', kind: 'entry.delete', targetId: 'old' }];
  const out = overlayList([{ id: 'old' }, { id: 'keep' }] as { id: string }[], q, 'entry.create', 'entry.delete', (b) => b.date === 'd1');
  assert.deepEqual(out.map((x) => x.id), ['keep', 'tmp_x']);
  assert.equal(overlayList([], q, 'entry.create', 'entry.delete', (b) => b.date === 'zz').length, 0);
  const f = overlayFasts([{ id: 'a', end: '' }], [{ id: 'u', kind: 'fast.update', targetId: 'a', body: { end: 'E' } }]);
  assert.equal(f[0].end, 'E');
});

test('network error detection', () => {
  assert.equal(isNetworkError({ status: 0 }), true);
  assert.equal(isNetworkError({ status: 0, isAbort: true }), false);
  assert.equal(isNetworkError({ status: 400 }), false);
});

test('mood upsert keeps one queued write per date, last wins (replay cannot duplicate)', () => {
  let q = enqueue([], { id: 'a', kind: 'mood.upsert', body: { date: '2026-01-01', mood: 2 } });
  q = enqueue(q, { id: 'b', kind: 'mood.upsert', body: { date: '2026-01-02', mood: 4 } });
  q = enqueue(q, { id: 'c', kind: 'mood.upsert', body: { date: '2026-01-01', mood: 5 } });
  assert.equal(q.length, 2);
  assert.equal(overlayMood({ id: 'r1', mood: 1 }, q, '2026-01-01')?.mood, 5);
  assert.equal(overlayMood({ id: 'r1', mood: 1 }, q, '2026-01-01')?.id, 'r1');
});

test('body value delete of a queued create cancels both; overlay filters by kind', () => {
  const t = newTempId();
  let q = enqueue([], { id: 'a', kind: 'body.create', tempId: t, body: { kind: 'resting_hr', value: 60 } });
  const shown = overlayList<{ id: string }>([], q, 'body.create', 'body.delete', (b) => b.kind === 'resting_hr');
  assert.equal(shown.length, 1);
  assert.equal(overlayList<{ id: string }>([], q, 'body.create', 'body.delete', (b) => b.kind === 'blood_glucose').length, 0);
  q = enqueue(q, { id: 'd', kind: 'body.delete', targetId: t });
  assert.equal(q.length, 0);
});
