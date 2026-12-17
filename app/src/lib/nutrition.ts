// Pure helpers: no React, no I/O. Everything is stored metric; conversion happens at the edge.
export type Sex = 'male' | 'female';
export type Activity = 'sedentary' | 'light' | 'moderate' | 'active' | 'very_active';
export type GoalType = 'lose' | 'maintain' | 'gain';
export type Units = 'metric' | 'imperial';
export type Pcts = { protein: number; carbs: number; fat: number };

export const ACTIVITY_FACTOR: Record<Activity, number> = {
  sedentary: 1.2, light: 1.375, moderate: 1.55, active: 1.725, very_active: 1.9,
};
export const KCAL_PER_KG = 7700;
export const KCAL_PER_G = { protein: 4, carbs: 4, fat: 9 };

export const pad = (n: number) => String(n).padStart(2, '0');
export const dateKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export function parseKey(k: string): Date {
  const [y, m, d] = k.slice(0, 10).split('-').map(Number);
  return new Date(y, m - 1, d);
}
export function addDays(k: string, n: number): string {
  const d = parseKey(k);
  d.setDate(d.getDate() + n);
  return dateKey(d);
}

export function ageFromBirthdate(birthdate: string, now: Date = new Date()): number {
  const b = parseKey(birthdate);
  let age = now.getFullYear() - b.getFullYear();
  if (now.getMonth() < b.getMonth() || (now.getMonth() === b.getMonth() && now.getDate() < b.getDate())) age--;
  return age;
}

/** Mifflin-St Jeor resting energy, kcal/day. */
export function bmr(sex: Sex, kg: number, cm: number, age: number): number {
  return 10 * kg + 6.25 * cm - 5 * age + (sex === 'male' ? 5 : -161);
}
export const tdee = (b: number, a: Activity) => b * ACTIVITY_FACTOR[a];

/** Daily calorie target: TDEE shifted by the weekly rate, never below a safety floor. */
export function calorieGoal(t: number, goal: GoalType, weeklyRateKg: number, sex: Sex): number {
  const delta = (Math.abs(weeklyRateKg) * KCAL_PER_KG) / 7;
  const raw = goal === 'lose' ? t - delta : goal === 'gain' ? t + delta : t;
  const floor = sex === 'male' ? 1500 : 1200;
  return Math.round(Math.max(floor, raw));
}

export const defaultWater = (kg: number) => Math.min(3500, Math.max(2000, Math.round((kg * 33) / 250) * 250));

export function macroGrams(kcal: number, p: Pcts): Pcts {
  return {
    protein: Math.round((kcal * p.protein) / 100 / KCAL_PER_G.protein),
    carbs: Math.round((kcal * p.carbs) / 100 / KCAL_PER_G.carbs),
    fat: Math.round((kcal * p.fat) / 100 / KCAL_PER_G.fat),
  };
}

/** Set one share and spread the remainder over the others in proportion (the last takes the rounding). Always sums to 100. */
export function rebalance<K extends string>(p: Record<K, number>, key: K, value: number): Record<K, number> {
  const v = Math.max(0, Math.min(100, Math.round(value)));
  const others = (Object.keys(p) as K[]).filter((k) => k !== key);
  const rest = 100 - v;
  const sum = others.reduce((a, k) => a + p[k], 0);
  const out = { ...p, [key]: v } as Record<K, number>;
  let left = rest;
  others.forEach((k, i) => {
    const x = i === others.length - 1 ? left : sum === 0 ? Math.round(rest / others.length) : Math.round((p[k] / sum) * rest);
    out[k] = x; left -= x;
  });
  return out;
}

// ---- diet types: each suggests a default macro split (protein/carbs/fat %); guidance only
export type DietType = 'balanced' | 'vegetarian' | 'pescatarian' | 'vegan' | 'low_carb' | 'keto' | 'high_protein';
export const DIET_TYPES: DietType[] = ['balanced', 'vegetarian', 'pescatarian', 'vegan', 'low_carb', 'keto', 'high_protein'];
export const DIET_SPLIT: Record<DietType, Pcts> = {
  balanced: { protein: 25, carbs: 50, fat: 25 },
  low_carb: { protein: 30, carbs: 25, fat: 45 },
  keto: { protein: 20, carbs: 5, fat: 75 },
  high_protein: { protein: 35, carbs: 40, fat: 25 },
  vegetarian: { protein: 20, carbs: 55, fat: 25 },
  vegan: { protein: 20, carbs: 55, fat: 25 },
  pescatarian: { protein: 20, carbs: 55, fat: 25 },
};
export const asDiet = (v?: string | null): DietType => ((DIET_TYPES as string[]).includes(v ?? '') ? (v as DietType) : 'balanced');

// ---- meal split: share of the daily calories per meal
export type MealKey = 'breakfast' | 'lunch' | 'dinner' | 'snack';
export type MealSplit = Record<MealKey, number>;
export const DEFAULT_MEAL_SPLIT: MealSplit = { breakfast: 25, lunch: 30, dinner: 30, snack: 15 };
/** The stored split if it is a valid 4-way split summing to about 100, else null (no budgets). */
export function parseMealSplit(v: unknown): MealSplit | null {
  if (!v || typeof v !== 'object') return null;
  const o = v as Record<string, unknown>;
  const keys: MealKey[] = ['breakfast', 'lunch', 'dinner', 'snack'];
  if (!keys.every((k) => typeof o[k] === 'number' && (o[k] as number) >= 0)) return null;
  const sum = keys.reduce((a, k) => a + (o[k] as number), 0);
  return sum >= 99 && sum <= 101 ? (o as MealSplit) : null;
}
export const mealBudget = (goalKcal: number, split: MealSplit, meal: MealKey) => Math.round((goalKcal * split[meal]) / 100);

// ---- recipes vs diet
const MEAT = /\b(chicken|beef|pork|bacon|ham|sausage|turkey|lamb|veal|duck|salami|steak|mince|meatball|prosciutto|chorizo|gelatin|pollo|carne|cerdo|jam[oó]n|h[aä]hnchen|huhn|rind|schwein|speck|wurst|hack)/;
const FISH = /\b(fish|salmon|tuna|cod|shrimp|prawn|anchov|sardine|trout|mackerel|crab|lobster|mussel|squid|haddock|pescado|at[uú]n|lachs|thunfisch|fisch|garnele)/;
const ANIMAL = /\b(milk|cheese|butter|cream|yogh?urt|egg(?!plant)|honey|whey|ghee|mozzarella|parmesan|feta|quark|leche|queso|huevo|miel|milch|k[aä]se|sahne|eier|honig)/;
const PLANT_SWAP = /\b(peanut|nut|almond|cashew|cocoa|shea|apple|sunflower) butter|\b(coconut|almond|oat|soy|soya|rice|plant|cashew) (milk|cream|yogh?urt)|egg ?free/g;
const tagKey = (s: string) => s.toLowerCase().trim().replace(/[\s_]+/g, '-');
export type DietRecipe = { tags?: string[]; ingredients?: { name: string }[]; kcal_serving: number; protein_serving: number; carbs_serving: number; fat_serving: number };

/** Does a recipe fit a diet? A matching tag wins; otherwise ingredient keywords (veg diets) or macro shares (low carb, keto, high protein). */
export function recipeFitsDiet(r: DietRecipe, diet: DietType): boolean {
  if (diet === 'balanced') return true;
  const tags = (r.tags ?? []).map(tagKey);
  const has = (...k: string[]) => k.some((x) => tags.includes(x));
  const names = (r.ingredients ?? []).map((i) => i.name.toLowerCase().replace(PLANT_SWAP, ''));
  const veg = (...banned: RegExp[]) => names.length > 0 && !names.some((n) => banned.some((re) => re.test(n)));
  const kcal = r.kcal_serving || 0;
  const share = (g: number, k: number) => (kcal > 0 ? (g * k) / kcal : 0);
  switch (diet) {
    case 'vegan': return has('vegan') || veg(MEAT, FISH, ANIMAL);
    case 'vegetarian': return has('vegetarian', 'vegan') || veg(MEAT, FISH);
    case 'pescatarian': return has('pescatarian', 'vegetarian', 'vegan') || veg(MEAT);
    case 'low_carb': return has('low-carb', 'keto') || (kcal > 0 && share(r.carbs_serving, 4) <= 0.25);
    case 'keto': return has('keto') || (kcal > 0 && share(r.carbs_serving, 4) <= 0.1);
    case 'high_protein': return has('high-protein') || (kcal > 0 && share(r.protein_serving, 4) >= 0.3);
  }
}

/** Weeks to reach goal at the given weekly rate; null if not meaningful. */
export function projectedGoalDate(fromKg: number, goalKg: number, weeklyRateKg: number, now: Date = new Date()): Date | null {
  const diff = Math.abs(fromKg - goalKg);
  if (!weeklyRateKg || diff < 0.05) return null;
  const d = new Date(now);
  d.setDate(d.getDate() + Math.ceil((diff / Math.abs(weeklyRateKg)) * 7));
  return d;
}

// units
export const kgToLb = (kg: number) => kg * 2.2046226218;
export const lbToKg = (lb: number) => lb / 2.2046226218;
export const cmToIn = (cm: number) => cm / 2.54;
export const inToCm = (i: number) => i * 2.54;
export const mlToFlOz = (ml: number) => ml / 29.5735295625;
export const flOzToMl = (oz: number) => oz * 29.5735295625;
export const gToOz = (g: number) => g / 28.349523125;
export const ozToG = (oz: number) => oz * 28.349523125;
export const r1 = (n: number) => Math.round(n * 10) / 10;

export const weightOut = (kg: number, u: Units) => r1(u === 'imperial' ? kgToLb(kg) : kg);
export const weightIn = (v: number, u: Units) => (u === 'imperial' ? lbToKg(v) : v);
export const weightUnit = (u: Units) => (u === 'imperial' ? 'lb' : 'kg');
export const lenOut = (cm: number, u: Units) => r1(u === 'imperial' ? cmToIn(cm) : cm);
export const lenIn = (v: number, u: Units) => (u === 'imperial' ? inToCm(v) : v);
export const lenUnit = (u: Units) => (u === 'imperial' ? 'in' : 'cm');
export const volOut = (ml: number, u: Units) => Math.round(u === 'imperial' ? mlToFlOz(ml) : ml);
export const volUnit = (u: Units) => (u === 'imperial' ? 'fl oz' : 'ml');

export type Per100 = { kcal_100g: number; protein_100g: number; carbs_100g: number; fat_100g: number };
export function scaleFood(f: Per100, grams: number) {
  const k = grams / 100;
  return {
    kcal: Math.round(f.kcal_100g * k),
    protein: r1(f.protein_100g * k),
    carbs: r1(f.carbs_100g * k),
    fat: r1(f.fat_100g * k),
  };
}

/** Consecutive logged days ending today (or yesterday, if today is not logged yet). */
export function currentStreak(dates: Iterable<string>, today: string): number {
  const set = new Set(Array.from(dates, (d) => d.slice(0, 10)));
  let day = set.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (set.has(day)) { n++; day = addDays(day, -1); }
  return n;
}
export function longestStreak(dates: Iterable<string>): number {
  const days = Array.from(new Set(Array.from(dates, (d) => d.slice(0, 10)))).sort();
  let best = 0, run = 0, prev = '';
  for (const d of days) {
    run = prev && addDays(prev, 1) === d ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  return best;
}

export function fmtDuration(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
}

// ---- extra nutrients: general adult reference values (guidance only, not medical advice)
export const NUTRIENT_REF = { fiberMinG: 30, sugarMaxG: 50, saltMaxG: 6, satfatKcalShare: 0.1 } as const;
export const DEFAULT_STEP_GOAL = 8000;
export type Extras = { sugar: number; fiber: number; satfat: number; salt: number };
export type NutrientStatus = 'good' | 'near' | 'over' | 'low';

/** Saturated fat limit in grams: a share of the calorie goal at 9 kcal/g. */
export const satfatLimitG = (kcalGoal: number) => Math.round((kcalGoal * NUTRIENT_REF.satfatKcalShare) / KCAL_PER_G.fat);

/** 'min' targets are met at or above the value; 'max' limits turn 'near' at 80% and 'over' above 100%. */
export function nutrientStatus(kind: 'min' | 'max', value: number, ref: number): NutrientStatus {
  if (kind === 'min') return value >= ref ? 'good' : 'low';
  return value > ref ? 'over' : value >= ref * 0.8 ? 'near' : 'good';
}

export type Per100Extras = { sugar_100g?: number; fiber_100g?: number; satfat_100g?: number; salt_100g?: number };
export function scaleExtras(f: Per100Extras, grams: number): Extras {
  const k = grams / 100;
  return { sugar: r1((f.sugar_100g ?? 0) * k), fiber: r1((f.fiber_100g ?? 0) * k), satfat: r1((f.satfat_100g ?? 0) * k), salt: r2((f.salt_100g ?? 0) * k) };
}
export const r2 = (n: number) => Math.round(n * 100) / 100;

/** Rough walking energy: 0.04 kcal per step at 70 kg, scaled by body weight. */
export const stepsKcal = (steps: number, kg: number) => Math.round(Math.max(0, steps) * 0.04 * (kg > 0 ? kg : 70) / 70);

/** Monday of the week containing the given day key. */
export function weekStart(k: string): string {
  const dow = (parseKey(k).getDay() + 6) % 7;
  return addDays(k, -dow);
}

/** Merge ingredient lines by name (case-insensitive), summing grams. */
export function mergeIngredients(lines: { name: string; grams: number }[]): { name: string; grams: number }[] {
  const m = new Map<string, { name: string; grams: number }>();
  for (const l of lines) {
    const key = l.name.trim().toLowerCase();
    const cur = m.get(key);
    if (cur) cur.grams += l.grams; else m.set(key, { name: l.name.trim(), grams: l.grams });
  }
  return Array.from(m.values()).map((x) => ({ name: x.name, grams: Math.round(x.grams) }));
}

/** Normalise "H:MM"/"HH:MM" to "HH:MM"; null when invalid. */
export function normTime(s: string): string | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(s.trim());
  if (!m || +m[1] > 23 || +m[2] > 59) return null;
  return `${pad(+m[1])}:${m[2]}`;
}
/** Shift an HH:MM time by minutes, wrapping around midnight. */
export function shiftTime(s: string, min: number): string {
  const [h, m] = (normTime(s) ?? '08:00').split(':').map(Number);
  const t = (((h * 60 + m + min) % 1440) + 1440) % 1440;
  return `${pad(Math.floor(t / 60))}:${pad(t % 60)}`;
}

type PortionRecipe = { servings: number; ingredients: { amount_g: number }[]; kcal_serving: number; protein_serving: number; carbs_serving: number; fat_serving: number; sugar_serving?: number; fiber_serving?: number; satfat_serving?: number; salt_serving?: number };
/** Diary snapshot for eating `servings` portions of a recipe, including the optional micronutrients. */
export function recipePortion(r: PortionRecipe, servings: number) {
  return {
    amount_g: Math.round((r.ingredients.reduce((a, i) => a + i.amount_g, 0) / (r.servings || 1)) * servings),
    kcal: Math.round(r.kcal_serving * servings), protein: r1(r.protein_serving * servings), carbs: r1(r.carbs_serving * servings), fat: r1(r.fat_serving * servings),
    sugar: r1((r.sugar_serving ?? 0) * servings), fiber: r1((r.fiber_serving ?? 0) * servings), satfat: r1((r.satfat_serving ?? 0) * servings), salt: r1((r.salt_serving ?? 0) * servings),
  };
}

// ---- calendar
/** Monday-first cells for the month containing the key; null pads the first week. */
export function monthCells(k: string): { cells: (string | null)[]; first: string; last: string } {
  const d = parseKey(k);
  const first = dateKey(new Date(d.getFullYear(), d.getMonth(), 1));
  const n = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  const lead = (parseKey(first).getDay() + 6) % 7;
  const cells: (string | null)[] = Array(lead).fill(null);
  for (let i = 0; i < n; i++) cells.push(addDays(first, i));
  return { cells, first, last: addDays(first, n - 1) };
}
export const addMonths = (k: string, n: number) => { const d = parseKey(k); return dateKey(new Date(d.getFullYear(), d.getMonth() + n, 1)); };
/** Calorie goal counts as met within +-10%. */
export const goalMet = (kcal: number, goal: number) => kcal > 0 && goal > 0 && Math.abs(kcal - goal) <= goal * 0.1;

// ---- mood
/** Average kcal on good (4-5) vs low (1-2) mood days; null until both groups have at least `min` days. */
export function moodCorrelation(days: { mood: number; kcal: number }[], min = 3) {
  const avg = (a: { kcal: number }[]) => Math.round(a.reduce((s, x) => s + x.kcal, 0) / a.length);
  const good = days.filter((d) => d.mood >= 4 && d.kcal > 0), low = days.filter((d) => d.mood <= 2 && d.kcal > 0);
  return good.length >= min && low.length >= min ? { good: avg(good), low: avg(low), nGood: good.length, nLow: low.length } : null;
}

// ---- body values
export type GlucoseUnit = 'mg/dL' | 'mmol/L';
export const GLUCOSE_FACTOR = 18.016;
export const glucoseConvert = (v: number, from: GlucoseUnit, to: GlucoseUnit) => (from === to ? v : from === 'mg/dL' ? v / GLUCOSE_FACTOR : v * GLUCOSE_FACTOR);
