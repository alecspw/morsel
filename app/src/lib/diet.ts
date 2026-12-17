import { asDiet, recipeFitsDiet, type DietRecipe } from './nutrition';
import { useSession } from './session';

/** The user's diet and a recipe predicate for the recipes tab; `active` is false for the balanced default. */
export function useDietFilter() {
  const diet = asDiet(useSession().user?.diet_type);
  return { diet, active: diet !== 'balanced', fits: (r: DietRecipe) => recipeFitsDiet(r, diet) };
}
