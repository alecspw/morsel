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

/** Set one macro share and spread the remainder over the other two in proportion. Always sums to 100. */
export function rebalance(p: Pcts, key: keyof Pcts, value: number): Pcts {
  const v = Math.max(0, Math.min(100, Math.round(value)));
  const others = (['protein', 'carbs', 'fat'] as const).filter((k) => k !== key);
  const rest = 100 - v;
  const sum = p[others[0]] + p[others[1]];
  const a = sum === 0 ? Math.round(rest / 2) : Math.round((p[others[0]] / sum) * rest);
  return { ...p, [key]: v, [others[0]]: a, [others[1]]: rest - a } as Pcts;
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
