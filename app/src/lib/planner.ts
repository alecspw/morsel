import { addGrocery, addEntry } from './api';
import { mergeIngredients } from './nutrition';
import { pb, uid } from './pb';
import type { Meal, PlanItem, Recipe } from './types';

export const planWeek = (from: string, to: string) => pb.collection('meal_plan').getFullList<PlanItem>({
  filter: pb.filter('user = {:u} && date >= {:a} && date <= {:b}', { u: uid(), a: from, b: to }), expand: 'recipe', sort: 'created',
});
export const addToPlan = (date: string, meal: Meal, recipe: string, servings = 1) => pb.collection('meal_plan').create({ user: uid(), date, meal, recipe, servings, done: false });
export const setServings = (id: string, servings: number) => pb.collection('meal_plan').update(id, { servings });
export const removePlan = (id: string) => pb.collection('meal_plan').delete(id);

/** Log the planned recipe portion to the diary on its date, then flag the plan item as done. */
export async function completePlan(p: PlanItem) {
  const r = p.expand?.recipe;
  if (!r) throw new Error('Recipe missing');
  const s = p.servings;
  await addEntry({
    date: p.date.slice(0, 10), meal: p.meal, recipe: r.id, name: r.name,
    amount_g: Math.round((r.ingredients.reduce((a, i) => a + i.amount_g, 0) / (r.servings || 1)) * s),
    kcal: Math.round(r.kcal_serving * s), protein: +(r.protein_serving * s).toFixed(1), carbs: +(r.carbs_serving * s).toFixed(1), fat: +(r.fat_serving * s).toFixed(1),
  });
  await pb.collection('meal_plan').update(p.id, { done: true });
}

/** Ingredients of every not-yet-eaten planned recipe, scaled by servings and merged by name. */
export function groceryLines(items: PlanItem[]) {
  const lines: { name: string; grams: number }[] = [];
  for (const p of items) {
    const r: Recipe | undefined = p.expand?.recipe;
    if (!r || p.done) continue;
    const k = p.servings / (r.servings || 1);
    for (const i of r.ingredients) lines.push({ name: i.name, grams: i.amount_g * k });
  }
  return mergeIngredients(lines);
}
export async function addPlanToGrocery(items: PlanItem[]) {
  const lines = groceryLines(items);
  await addGrocery(lines.map((l) => ({ name: l.name, quantity: `${l.grams} g` })));
  return lines.length;
}
