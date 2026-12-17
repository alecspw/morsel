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

test('nutrient references and status', () => {
  assert.equal(n.satfatLimitG(2000), 22);
  assert.equal(n.nutrientStatus('min', 30, n.NUTRIENT_REF.fiberMinG), 'good');
  assert.equal(n.nutrientStatus('min', 12, n.NUTRIENT_REF.fiberMinG), 'low');
  assert.equal(n.nutrientStatus('max', 30, n.NUTRIENT_REF.sugarMaxG), 'good');
  assert.equal(n.nutrientStatus('max', 45, n.NUTRIENT_REF.sugarMaxG), 'near');
  assert.equal(n.nutrientStatus('max', 50, n.NUTRIENT_REF.sugarMaxG), 'near');
  assert.equal(n.nutrientStatus('max', 50.1, n.NUTRIENT_REF.sugarMaxG), 'over');
});

test('scaleExtras snapshots per-100g values', () => {
  assert.deepEqual(n.scaleExtras({ sugar_100g: 10, fiber_100g: 3, satfat_100g: 2, salt_100g: 1.2 }, 150), { sugar: 15, fiber: 4.5, satfat: 3, salt: 1.8 });
  assert.deepEqual(n.scaleExtras({}, 100), { sugar: 0, fiber: 0, satfat: 0, salt: 0 });
});

test('steps to kcal scales with weight', () => {
  assert.equal(n.stepsKcal(10000, 70), 400);
  assert.equal(n.stepsKcal(10000, 140), 800);
  assert.equal(n.stepsKcal(5000, 0), 200);
  assert.equal(n.stepsKcal(-5, 70), 0);
});

test('weekStart is Monday', () => {
  assert.equal(n.weekStart('2026-03-04'), '2026-03-02'); // Wednesday
  assert.equal(n.weekStart('2026-03-02'), '2026-03-02');
  assert.equal(n.weekStart('2026-03-08'), '2026-03-02'); // Sunday
});

test('mergeIngredients sums by name', () => {
  assert.deepEqual(n.mergeIngredients([{ name: 'Oats', grams: 40 }, { name: 'milk', grams: 200 }, { name: 'oats ', grams: 60.4 }]), [{ name: 'Oats', grams: 100 }, { name: 'milk', grams: 200 }]);
});

test('time helpers', () => {
  assert.equal(n.normTime('8:05'), '08:05');
  assert.equal(n.normTime('24:00'), null);
  assert.equal(n.normTime('nope'), null);
  assert.equal(n.shiftTime('23:45', 30), '00:15');
  assert.equal(n.shiftTime('00:10', -30), '23:40');
});

test('recipePortion snapshots micros per serving', () => {
  const r = { servings: 2, ingredients: [{ amount_g: 300 }, { amount_g: 100 }], kcal_serving: 400, protein_serving: 20, carbs_serving: 40, fat_serving: 10, sugar_serving: 5, fiber_serving: 3, salt_serving: 0.5 };
  assert.deepEqual(n.recipePortion(r, 1.5), { amount_g: 300, kcal: 600, protein: 30, carbs: 60, fat: 15, sugar: 7.5, fiber: 4.5, satfat: 0, salt: 0.8 });
});

test('diet splits sum to 100 and match the documented presets', () => {
  for (const d of n.DIET_TYPES) assert.equal(n.DIET_SPLIT[d].protein + n.DIET_SPLIT[d].carbs + n.DIET_SPLIT[d].fat, 100, d);
  assert.deepEqual(n.DIET_SPLIT.keto, { protein: 20, carbs: 5, fat: 75 });
  assert.deepEqual(n.DIET_SPLIT.low_carb, { protein: 30, carbs: 25, fat: 45 });
  assert.deepEqual(n.DIET_SPLIT.high_protein, { protein: 35, carbs: 40, fat: 25 });
  assert.equal(n.asDiet('nope'), 'balanced');
});

test('rebalance works for the four-way meal split', () => {
  for (const key of ['breakfast', 'lunch', 'dinner', 'snack'] as const) {
    for (const v of [0, 7, 33, 60, 100]) {
      const r = n.rebalance(n.DEFAULT_MEAL_SPLIT, key, v);
      assert.equal(r.breakfast + r.lunch + r.dinner + r.snack, 100);
      assert.equal(r[key], v);
      assert.ok(Object.values(r).every((x) => x >= 0));
    }
  }
  assert.equal(n.mealBudget(2000, n.DEFAULT_MEAL_SPLIT, 'lunch'), 600);
  assert.equal(n.parseMealSplit({ breakfast: 50, lunch: 50 }), null);
  assert.ok(n.parseMealSplit(n.DEFAULT_MEAL_SPLIT));
});

test('recipeFitsDiet', () => {
  const base = { kcal_serving: 500, protein_serving: 20, carbs_serving: 60, fat_serving: 20 };
  const ing = (...a: string[]) => a.map((name) => ({ name }));
  assert.equal(n.recipeFitsDiet({ ...base, ingredients: ing('Chicken breast', 'Rice') }, 'vegetarian'), false);
  assert.equal(n.recipeFitsDiet({ ...base, ingredients: ing('Chicken breast', 'Rice') }, 'balanced'), true);
  assert.equal(n.recipeFitsDiet({ ...base, ingredients: ing('Salmon', 'Rice') }, 'pescatarian'), true);
  assert.equal(n.recipeFitsDiet({ ...base, ingredients: ing('Salmon', 'Rice') }, 'vegetarian'), false);
  assert.equal(n.recipeFitsDiet({ ...base, ingredients: ing('Eggplant', 'Peanut butter', 'Oat milk', 'Champignons') }, 'vegan'), true);
  assert.equal(n.recipeFitsDiet({ ...base, ingredients: ing('Eggs', 'Flour') }, 'vegan'), false);
  assert.equal(n.recipeFitsDiet({ ...base, ingredients: [], tags: ['Vegan'] }, 'vegetarian'), true);
  assert.equal(n.recipeFitsDiet({ ...base, ingredients: [] }, 'vegan'), false);
  assert.equal(n.recipeFitsDiet({ ...base, carbs_serving: 10, ingredients: [] }, 'keto'), true);
  assert.equal(n.recipeFitsDiet({ ...base, carbs_serving: 25, ingredients: [] }, 'keto'), false);
  assert.equal(n.recipeFitsDiet({ ...base, protein_serving: 40, ingredients: [] }, 'high_protein'), true);
});

test('monthCells, goalMet, moodCorrelation, glucose', () => {
  const m = n.monthCells('2026-02-10'); // Feb 2026 starts on a Sunday
  assert.equal(m.first, '2026-02-01'); assert.equal(m.last, '2026-02-28');
  assert.equal(m.cells.filter((c) => c === null).length, 6); assert.equal(m.cells.length, 34);
  assert.equal(n.addMonths('2026-12-17', 1), '2027-01-01');
  assert.equal(n.goalMet(1900, 2000), true); assert.equal(n.goalMet(1700, 2000), false); assert.equal(n.goalMet(0, 2000), false);
  assert.equal(n.moodCorrelation([{ mood: 5, kcal: 2000 }, { mood: 1, kcal: 1500 }]), null);
  const d = [4, 5, 4].map((mood) => ({ mood, kcal: 2100 })).concat([1, 2, 2].map((mood) => ({ mood, kcal: 1800 })));
  assert.deepEqual(n.moodCorrelation(d), { good: 2100, low: 1800, nGood: 3, nLow: 3 });
  assert.equal(Math.round(n.glucoseConvert(5.5, 'mmol/L', 'mg/dL')), 99);
  assert.equal(n.glucoseConvert(100, 'mg/dL', 'mg/dL'), 100);
});
