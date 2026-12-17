import type { RecordModel } from 'pocketbase';
import type { Activity, GoalType, Sex, Units } from './nutrition';

export type Meal = 'breakfast' | 'lunch' | 'dinner' | 'snack';
export const MEALS: { key: Meal; label: string; icon: string }[] = [
  { key: 'breakfast', label: 'Breakfast', icon: 'cafe-outline' },
  { key: 'lunch', label: 'Lunch', icon: 'restaurant-outline' },
  { key: 'dinner', label: 'Dinner', icon: 'moon-outline' },
  { key: 'snack', label: 'Snacks', icon: 'nutrition-outline' },
];

export interface User extends RecordModel {
  name: string; sex: Sex; birthdate: string; height_cm: number; activity_level: Activity; goal_type: GoalType;
  start_weight_kg: number; goal_weight_kg: number; weekly_rate_kg: number; units: Units; calorie_goal: number;
  protein_pct: number; carbs_pct: number; fat_pct: number; water_goal_ml: number; fasting_plan: string; onboarded: boolean;
}

export interface Food {
  id?: string; name: string; brand?: string; barcode?: string; serving_g?: number; serving_label?: string;
  kcal_100g: number; protein_100g: number; carbs_100g: number; fat_100g: number;
  sugar_100g?: number; fiber_100g?: number; satfat_100g?: number; salt_100g?: number; source?: 'off' | 'custom' | 'ai';
}

export interface Entry extends RecordModel {
  user: string; date: string; meal: Meal; food?: string; recipe?: string; name: string; amount_g: number;
  kcal: number; protein: number; carbs: number; fat: number;
}

export interface Ingredient { name: string; amount_g: number; kcal: number; protein: number; carbs: number; fat: number }
export interface Recipe extends RecordModel {
  owner?: string; name: string; description: string; servings: number; prep_min: number; image?: string;
  tags: string[]; ingredients: Ingredient[]; steps: string[];
  kcal_serving: number; protein_serving: number; carbs_serving: number; fat_serving: number;
}
export interface Fast extends RecordModel { user: string; start: string; end?: string; target_hours: number; plan: string }
export interface Weight extends RecordModel { date: string; kg: number }
export interface Exercise extends RecordModel { date: string; name: string; minutes: number; kcal: number }
export interface Grocery extends RecordModel { name: string; quantity: string; checked: boolean; recipe?: string }
