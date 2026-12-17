import test from 'node:test';
import assert from 'node:assert/strict';
import { de } from './de';
import { en } from './en';
import { es } from './es';

const ph = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join(',');

test('every language has the same keys and placeholders as English', () => {
  for (const [name, d] of [['de', de], ['es', es]] as const) {
    assert.deepEqual(Object.keys(d).sort(), Object.keys(en).sort(), name);
    for (const k of Object.keys(en) as (keyof typeof en)[]) assert.equal(ph(d[k]), ph(en[k]), `${name}:${k}`);
  }
});
