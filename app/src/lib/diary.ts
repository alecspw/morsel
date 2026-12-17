import { addDays } from './nutrition';
import { addEntry } from './api';
import { pb, uid } from './pb';
import type { Entry, Meal, SavedItem, SavedMeal } from './types';

const round1 = (n: number) => Math.round(n * 10) / 10;

export const savedMeals = () => pb.collection('meals').getFullList<SavedMeal>({ filter: pb.filter('user = {:u}', { u: uid() }), sort: 'name' });

const toItem = (e: Entry): SavedItem => ({
  name: e.name, amount_g: e.amount_g, kcal: e.kcal, protein: e.protein, carbs: e.carbs, fat: e.fat,
  sugar: e.sugar ?? 0, fiber: e.fiber ?? 0, satfat: e.satfat ?? 0, salt: e.salt ?? 0, ...(e.food ? { food: e.food } : {}),
});
export const saveMeal = (name: string, entries: Entry[]) => pb.collection('meals').create({ user: uid(), name: name.trim(), items: entries.map(toItem) });

/** Log every item of a saved meal, scaled by a portion multiplier. */
export async function logSavedMeal(m: SavedMeal, mult: number, date: string, meal: Meal) {
  for (const i of m.items) {
    await addEntry({
      date, meal, food: i.food, name: i.name, amount_g: round1(i.amount_g * mult), kcal: Math.round(i.kcal * mult),
      protein: round1(i.protein * mult), carbs: round1(i.carbs * mult), fat: round1(i.fat * mult),
      sugar: round1((i.sugar ?? 0) * mult), fiber: round1((i.fiber ?? 0) * mult), satfat: round1((i.satfat ?? 0) * mult), salt: round1((i.salt ?? 0) * mult),
    });
  }
}

export async function copyEntries(entries: Entry[], date: string, meal: Meal) {
  for (const e of entries) {
    await addEntry({
      date, meal, food: e.food, recipe: e.recipe, name: e.name, amount_g: e.amount_g, kcal: e.kcal, protein: e.protein, carbs: e.carbs, fat: e.fat,
      sugar: e.sugar ?? 0, fiber: e.fiber ?? 0, satfat: e.satfat ?? 0, salt: e.salt ?? 0,
    });
  }
}
export async function entriesFor(date: string, meal: Meal) {
  return pb.collection('diary_entries').getFullList<Entry>({ filter: pb.filter('user = {:u} && date >= {:a} && date <= {:a} && meal = {:m}', { u: uid(), a: date, m: meal }), sort: 'created' });
}
export const yesterdayOf = (date: string) => addDays(date, -1);
