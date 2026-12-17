import type { RecordModel } from 'pocketbase';
import { t } from '../i18n';
import type { Activity, DietType, GoalType, Sex, Units } from './nutrition';

export type Meal = 'breakfast' | 'lunch' | 'dinner' | 'snack';
export const MEALS: { key: Meal; icon: string }[] = [
  { key: 'breakfast', icon: 'cafe-outline' },
  { key: 'lunch', icon: 'restaurant-outline' },
  { key: 'dinner', icon: 'moon-outline' },
  { key: 'snack', icon: 'nutrition-outline' },
];
export const mealLabel = (k: Meal) => t(`meal.${k}`);
export type MealReminders = Partial<Record<Meal, string>>;

export interface User extends RecordModel {
  name: string; sex: Sex; birthdate: string; height_cm: number; activity_level: Activity; goal_type: GoalType;
  start_weight_kg: number; goal_weight_kg: number; weekly_rate_kg: number; units: Units; calorie_goal: number;
  protein_pct: number; carbs_pct: number; fat_pct: number; water_goal_ml: number; fasting_plan: string; onboarded: boolean;
  step_goal?: number; diet_type?: DietType | ''; meal_split?: Partial<Record<Meal, number>> | null; language?: 'en' | 'de' | 'es' | ''; meal_reminders?: MealReminders | null;
}

export interface Food {
  id?: string; name: string; brand?: string; barcode?: string; serving_g?: number; serving_label?: string;
  kcal_100g: number; protein_100g: number; carbs_100g: number; fat_100g: number;
  sugar_100g?: number; fiber_100g?: number; satfat_100g?: number; salt_100g?: number; source?: 'off' | 'custom' | 'ai';
}

export interface Entry extends RecordModel {
  user: string; date: string; meal: Meal; food?: string; recipe?: string; name: string; amount_g: number;
  kcal: number; protein: number; carbs: number; fat: number; sugar?: number; fiber?: number; satfat?: number; salt?: number;
}

export interface Ingredient { name: string; amount_g: number; kcal: number; protein: number; carbs: number; fat: number }
export interface Recipe extends RecordModel {
  owner?: string; name: string; description: string; servings: number; prep_min: number; image?: string;
  tags: string[]; ingredients: Ingredient[]; steps: string[];
  kcal_serving: number; protein_serving: number; carbs_serving: number; fat_serving: number;
  sugar_serving?: number; fiber_serving?: number; satfat_serving?: number; salt_serving?: number; household?: string;
}
export interface Household extends RecordModel { name: string; owner: string; members: string[]; invite_code: string; expand?: { members?: { id: string; name?: string; email?: string }[] } }
export interface RecipePhoto extends RecordModel { user: string; recipe: string; image: string }
export interface Fast extends RecordModel { user: string; start: string; end?: string; target_hours: number; plan: string }
export interface Weight extends RecordModel { date: string; kg: number }
export interface Exercise extends RecordModel { date: string; name: string; minutes: number; kcal: number }
export interface Grocery extends RecordModel { name: string; quantity: string; checked: boolean; recipe?: string; household?: string }

export interface SavedItem { name: string; amount_g: number; kcal: number; protein: number; carbs: number; fat: number; sugar?: number; fiber?: number; satfat?: number; salt?: number; food?: string }
export interface SavedMeal extends RecordModel { user: string; name: string; items: SavedItem[] }
export interface PlanItem extends RecordModel { user: string; date: string; meal: Meal; recipe: string; servings: number; done: boolean; expand?: { recipe?: Recipe } }
export interface ActivityLog extends RecordModel { user: string; date: string; steps: number; kcal: number; source: 'manual' | 'device' }
export interface Insights {
  stats: { days: number; avg_kcal: number; avg_protein: number; avg_carbs: number; avg_fat: number; avg_steps: number; weight_change_kg: number | null; fasts_completed: number };
  summary: string | null; tips: string[]; ai: boolean;
}
export interface MoodLog extends RecordModel { user: string; date: string; mood: number; energy: number; hunger: number; tags: string[]; note: string }
export type BodyKind = 'blood_pressure' | 'blood_glucose' | 'resting_hr';
export interface BodyValue extends RecordModel { user: string; date: string; kind: BodyKind; systolic?: number; diastolic?: number; value?: number; unit?: string; note?: string }
export interface LabelScan { name?: string; brand?: string; serving_g?: number; kcal_100g: number; protein_100g: number; carbs_100g: number; fat_100g: number; sugar_100g: number; fiber_100g: number; satfat_100g: number; salt_100g: number }
export interface Ideas {
  remaining: { kcal: number; protein: number; carbs: number; fat: number };
  recipes: { id: string; name: string; kcal_serving: number; protein_serving: number; carbs_serving: number; fat_serving: number; score: number }[];
  ai_suggestions: { name: string; description: string; kcal: number; protein: number; carbs: number; fat: number }[] | null;
}
