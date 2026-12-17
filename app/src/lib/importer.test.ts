import test from 'node:test';
import assert from 'node:assert/strict';
import { formatOf, previewImport } from './importer';

test('formatOf by extension', () => {
  assert.equal(formatOf('a.JSON'), 'morsel-json');
  assert.equal(formatOf('a.csv'), 'csv');
  assert.equal(formatOf('a.txt'), null);
});
test('preview json and csv', () => {
  const p = previewImport('morsel-json', JSON.stringify({ version: 1, exported_at: 'x', weights: [{ date: 'd', kg: 1 }], recipes: [{ name: 'Soup' }, { name: 'Pie' }], empty: [] }));
  assert.deepEqual(p.counts, [{ name: 'weights', n: 1 }, { name: 'recipes', n: 2 }]);
  assert.equal(p.total, 3);
  assert.equal(previewImport('csv', 'date,name\n2026-01-01,a\n2026-01-02,b\n').total, 2);
  assert.throws(() => previewImport('csv', 'date,name\n'));
  assert.throws(() => previewImport('morsel-json', '{}'));
});
