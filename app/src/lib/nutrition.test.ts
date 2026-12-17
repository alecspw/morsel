import test from 'node:test';
import assert from 'node:assert/strict';
import * as n from './nutrition';

test('bmr and tdee (Mifflin-St Jeor)', () => {
  assert.equal(Math.round(n.bmr('male', 80, 180, 30)), 1780);
  assert.equal(Math.round(n.bmr('female', 60, 165, 30)), 1320);
  assert.equal(Math.round(n.tdee(1780, 'moderate')), 2759);
});

test('calorie goal applies rate and floor', () => {
  assert.equal(n.calorieGoal(2500, 'lose', 0.5, 'male'), 2500 - 550);
  assert.equal(n.calorieGoal(2500, 'gain', 0.25, 'male'), 2775);
  assert.equal(n.calorieGoal(2500, 'maintain', 0.5, 'male'), 2500);
  assert.equal(n.calorieGoal(1500, 'lose', 1, 'female'), 1200);
  assert.equal(n.calorieGoal(1600, 'lose', 1, 'male'), 1500);
});

test('macro grams', () => {
  assert.deepEqual(n.macroGrams(2000, { protein: 25, carbs: 50, fat: 25 }), { protein: 125, carbs: 250, fat: 56 });
});

test('rebalance keeps sum at 100', () => {
  for (const key of ['protein', 'carbs', 'fat'] as const) {
    for (const v of [0, 13, 50, 99, 100]) {
      const r = n.rebalance({ protein: 25, carbs: 50, fat: 25 }, key, v);
      assert.equal(r.protein + r.carbs + r.fat, 100);
      assert.equal(r[key], v);
    }
  }
});

test('unit conversions round-trip', () => {
  assert.ok(Math.abs(n.lbToKg(n.kgToLb(72.5)) - 72.5) < 1e-9);
  assert.equal(n.weightOut(100, 'imperial'), 220.5);
  assert.equal(n.lenOut(180, 'imperial'), 70.9);
  assert.equal(n.volOut(250, 'metric'), 250);
});

test('scaleFood', () => {
  assert.deepEqual(n.scaleFood({ kcal_100g: 200, protein_100g: 10, carbs_100g: 20, fat_100g: 5 }, 150), { kcal: 300, protein: 15, carbs: 30, fat: 7.5 });
});

test('streaks', () => {
  const days = ['2026-03-01', '2026-03-02', '2026-03-03', '2026-03-05'];
  assert.equal(n.currentStreak(days, '2026-03-03'), 3);
  assert.equal(n.currentStreak(days, '2026-03-04'), 3);
  assert.equal(n.currentStreak(days, '2026-03-06'), 1);
  assert.equal(n.currentStreak(days, '2026-03-09'), 0);
  assert.equal(n.longestStreak(days), 3);
});

test('dates, age, projection', () => {
  assert.equal(n.addDays('2026-02-28', 1), '2026-03-01');
  assert.equal(n.ageFromBirthdate('1990-06-15', new Date(2026, 5, 14)), 35);
  assert.equal(n.ageFromBirthdate('1990-06-15', new Date(2026, 5, 15)), 36);
  const d = n.projectedGoalDate(80, 75, 0.5, new Date(2026, 0, 1))!;
  assert.equal(n.dateKey(d), '2026-03-12');
  assert.equal(n.projectedGoalDate(75, 75, 0.5), null);
});
