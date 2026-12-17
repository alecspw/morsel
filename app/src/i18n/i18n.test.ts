import test from 'node:test';
import assert from 'node:assert/strict';
import { de } from './de';
import { en } from './en';
import { es } from './es';
import { deSocial } from './de.social';
import { enSocial } from './en.social';
import { esSocial } from './es.social';

const ph = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join(',');

test('every language has the same keys and placeholders as English', () => {
  for (const [name, d] of [['de', de], ['es', es]] as const) {
    assert.deepEqual(Object.keys(d).sort(), Object.keys(en).sort(), name);
    for (const k of Object.keys(en) as (keyof typeof en)[]) assert.equal(ph(d[k]), ph(en[k]), `${name}:${k}`);
  }
});

test('social strings have the same keys and placeholders in every language', () => {
  for (const [name, d] of [['de', deSocial], ['es', esSocial]] as const) {
    assert.deepEqual(Object.keys(d).sort(), Object.keys(enSocial).sort(), name);
    for (const k of Object.keys(enSocial) as (keyof typeof enSocial)[]) assert.equal(ph(d[k]), ph(enSocial[k]), `${name}:${k}`);
  }
  for (const k of Object.keys(enSocial) as (keyof typeof enSocial)[]) assert.ok(!(k in en), `duplicate key ${k}`);
});
