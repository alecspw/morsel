import { Platform } from 'react-native';
import { addDays, dateKey } from './nutrition';
import { cached, getQueue, isNetworkError, newTempId, write } from './offline';
import { pb, uid } from './pb';
import { overlayActivity, overlayFasts, overlayList, overlayMood } from './queue';
import type { ImportFormat, ImportResult } from './importer';
import type { ActivityLog, BodyKind, BodyValue, Ideas, LabelScan, MoodLog, Entry, Fast, RecipePhoto, Exercise, Food, Grocery, Ingredient, Insights, Meal, Recipe } from './types';

const range = (from: string, to: string) => pb.filter('date >= {:a} && date <= {:b}', { a: from, b: to });
const mine = () => pb.filter('user = {:u}', { u: uid() });
export const day = (r: { date: string }) => r.date.slice(0, 10);

// ---- diary
export async function dayData(date: string) {
  const raw = await cached(`day.${date}`, async () => {
    const f = `${mine()} && ${range(date, date)}`;
    const [entries, water, exercises, activity] = await Promise.all([
      pb.collection('diary_entries').getFullList<Entry>({ filter: f, sort: 'created' }),
      pb.collection('water_logs').getFullList<{ id: string; ml: number }>({ filter: f, sort: 'created' }),
      pb.collection('exercises').getFullList<Exercise>({ filter: f, sort: 'created' }),
      pb.collection('activity').getFirstListItem<ActivityLog>(f).catch((e) => { if (isNetworkError(e)) throw e; return null; }), // missing on older servers or not logged yet
    ]);
    return { entries, water, exercises, activity };
  });
  const q = getQueue();
  const on = (b: Record<string, unknown>) => String(b.date).slice(0, 10) === date;
  return {
    entries: overlayList(raw.entries, q, 'entry.create', 'entry.delete', on),
    water: overlayList(raw.water, q, 'water.create', 'water.delete', on),
    exercises: raw.exercises,
    activity: overlayActivity(raw.activity, q, date),
  };
}

export const addWater = (date: string, ml: number) => write({ kind: 'water.create', tempId: newTempId(), body: { user: uid(), date, ml } });
export const deleteWater = (id: string) => write({ kind: 'water.delete', targetId: id });
export const deleteEntry = (id: string) => write({ kind: 'entry.delete', targetId: id });
export const addWeight = (date: string, kg: number) => write({ kind: 'weight.create', tempId: newTempId(), body: { user: uid(), date, kg } });
export const startFast = (body: { start: string; target_hours: number; plan: string }) => write({ kind: 'fast.create', tempId: newTempId(), body: { user: uid(), ...body } });
export const updateFast = (id: string, body: Record<string, unknown>) => write({ kind: 'fast.update', targetId: id, body });
export const fastsList = async () => overlayFasts(await cached('fasts', () => pb.collection('fasts').getFullList<Fast>({ filter: mine(), sort: '-start', batch: 200 })), getQueue());

export async function addEntry(e: { date: string; meal: Meal; food?: string; recipe?: string; name: string; amount_g: number; kcal: number; protein: number; carbs: number; fat: number; sugar?: number; fiber?: number; satfat?: number; salt?: number }) {
  return write({ kind: 'entry.create', tempId: newTempId(), body: { ...e, user: uid(), food: e.food || '', recipe: e.recipe || '' } });
}

/** Days (YYYY-MM-DD) in a range with their macro totals, for stats and streaks. */
export async function dailyTotals(from: string, to: string) {
  const rows = await pb.collection('diary_entries').getFullList<Entry>({
    filter: `${mine()} && ${range(from, to)}`, fields: 'date,kcal,protein,carbs,fat', batch: 500,
  });
  const m = new Map<string, { kcal: number; protein: number; carbs: number; fat: number }>();
  for (const r of rows) {
    const k = day(r);
    const t = m.get(k) ?? { kcal: 0, protein: 0, carbs: 0, fat: 0 };
    t.kcal += r.kcal; t.protein += r.protein; t.carbs += r.carbs; t.fat += r.fat;
    m.set(k, t);
  }
  return m;
}

// ---- foods
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : parseFloat(String(v ?? '')) || 0);

export function fromOff(p: Record<string, any>): Food | null { // eslint-disable-line @typescript-eslint/no-explicit-any
  const n = p.nutriments ?? {};
  const kcal = n['energy-kcal_100g'] ?? (n['energy_100g'] ? n['energy_100g'] / 4.184 : undefined);
  const name = p.product_name || p.generic_name;
  if (!name || kcal == null) return null;
  const sq = num(p.serving_quantity);
  return {
    name: String(name).trim(), brand: String(p.brands ?? '').split(',')[0].trim(), barcode: p.code ? String(p.code) : undefined,
    serving_g: sq || undefined, serving_label: p.serving_size || undefined,
    kcal_100g: Math.round(num(kcal)), protein_100g: num(n.proteins_100g), carbs_100g: num(n.carbohydrates_100g), fat_100g: num(n.fat_100g),
    sugar_100g: num(n.sugars_100g), fiber_100g: num(n.fiber_100g), satfat_100g: num(n['saturated-fat_100g']), salt_100g: num(n.salt_100g), source: 'off',
  };
}

export async function searchFoods(q: string): Promise<Food[]> {
  const query = q.trim();
  if (!query) return [];
  const local = pb.collection('foods').getList<Food & { id: string }>(1, 20, {
    filter: pb.filter('name ~ {:q} || brand ~ {:q}', { q: query }), sort: 'name',
  }).then((r) => r.items as Food[]).catch(() => [] as Food[]);
  const off = fetch(`https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(query)}&search_simple=1&action=process&json=1&page_size=20&fields=code,product_name,generic_name,brands,nutriments,serving_size,serving_quantity`)
    .then((r) => r.json()).then((j) => (j.products as Record<string, unknown>[]).map(fromOff).filter(Boolean) as Food[]).catch(() => [] as Food[]);
  const [a, b] = await Promise.all([local, off]);
  const seen = new Set(a.map((f) => f.barcode).filter(Boolean));
  return [...a, ...b.filter((f) => !f.barcode || !seen.has(f.barcode))];
}

export async function lookupBarcode(code: string): Promise<Food | null> {
  const clean = code.replace(/\D/g, '');
  try {
    const local = await pb.collection('foods').getFirstListItem<Food>(pb.filter('barcode = {:b}', { b: clean }));
    return local;
  } catch { /* fall through to server-side OFF lookup */ }
  try {
    return await pb.send<Food>(`/api/morsel/off/${clean}`, { method: 'GET' });
  } catch (e) {
    if ((e as { status?: number }).status === 404) return null;
    throw e;
  }
}

/** Make sure a food exists as a record so diary entries can reference it. Failure is non-fatal. */
export async function ensureFood(f: Food): Promise<string | undefined> {
  if (f.id) return f.id;
  try {
    if (f.barcode) {
      try { return (await pb.collection('foods').getFirstListItem(pb.filter('barcode = {:b}', { b: f.barcode }))).id; } catch { /* not found */ }
    }
    const rec = await pb.collection('foods').create({ ...f, owner: f.source === 'off' ? '' : uid(), source: f.source ?? 'custom' });
    return rec.id;
  } catch {
    try {
      const rec = await pb.collection('foods').create({ ...f, owner: uid(), source: f.source ?? 'custom' });
      return rec.id;
    } catch { return undefined; }
  }
}

export async function recentFoods(): Promise<Food[]> {
  const rows = await pb.collection('diary_entries').getList<Entry>(1, 80, { filter: `${mine()} && recipe = ""`, sort: '-created' });
  const seen = new Set<string>();
  const out: Food[] = [];
  for (const e of rows.items) {
    const k = e.name.toLowerCase();
    if (seen.has(k) || e.amount_g <= 0) continue;
    seen.add(k);
    const s = 100 / e.amount_g;
    out.push({ id: e.food || undefined, name: e.name, kcal_100g: Math.round(e.kcal * s), protein_100g: +(e.protein * s).toFixed(1), carbs_100g: +(e.carbs * s).toFixed(1), fat_100g: +(e.fat * s).toFixed(1), serving_g: e.amount_g });
    if (out.length >= 30) break;
  }
  return out;
}

// ---- favorites
export async function favorites() {
  return pb.collection('favorites').getFullList<{ id: string; food?: string; recipe?: string; expand?: { food?: Food & { id: string }; recipe?: Recipe } }>({
    filter: mine(), expand: 'food,recipe', sort: '-created',
  });
}
export async function toggleFavorite(kind: 'food' | 'recipe', id: string): Promise<boolean> {
  const ex = await pb.collection('favorites').getList(1, 1, { filter: `${mine()} && ${pb.filter(`${kind} = {:i}`, { i: id })}` });
  if (ex.items[0]) { await pb.collection('favorites').delete(ex.items[0].id); return false; }
  await pb.collection('favorites').create({ user: uid(), [kind]: id });
  return true;
}
export async function isFavorite(kind: 'food' | 'recipe', id: string) {
  const ex = await pb.collection('favorites').getList(1, 1, { filter: `${mine()} && ${pb.filter(`${kind} = {:i}`, { i: id })}` });
  return ex.items.length > 0;
}

// ---- AI
export async function aiEstimate(body: { text?: string; image_base64?: string; mime?: string }): Promise<Ingredient[]> {
  const r = await pb.send<{ items: Ingredient[] }>('/api/morsel/ai/estimate', { method: 'POST', body });
  return r.items;
}

/** Nutrition label photo -> per-100g values to review before saving. */
export const scanLabel = (image_base64: string, mime: string) => pb.send<LabelScan>('/api/morsel/ai/label', { method: 'POST', body: { image_base64, mime } });

/** Speech to text: multipart `audio`; the server validates by file extension, so the name must match the recording. */
export async function transcribe(uri: string): Promise<string> {
  const blob = await (await fetch(uri)).blob(); // works for blob: and file: URIs
  const mime = blob.type || 'audio/mp4';
  const ext = mime.includes('webm') ? 'webm' : mime.includes('ogg') ? 'ogg' : mime.includes('wav') ? 'wav' : mime.includes('mpeg') ? 'mp3' : 'm4a';
  const name = `voice.${ext}`;
  const fd = new FormData();
  fd.append('audio', Platform.OS === 'web' ? blob : ({ uri, name, type: mime } as unknown as Blob), name);
  return (await pb.send<{ text: string }>('/api/morsel/ai/transcribe', { method: 'POST', body: fd })).text;
}

// ---- meal ideas
export const mealIdeas = (date: string, meal?: Meal) => pb.send<Ideas>('/api/morsel/ideas', { method: 'POST', body: { date, ...(meal ? { meal } : {}) } });

// ---- mood journal (one row per user and day)
export const moodRange = (from: string, to: string) => pb.collection('mood_logs').getFullList<MoodLog>({ filter: `${mine()} && ${range(from, to)}`, sort: 'date' });
export const moodFor = async (date: string) => overlayMood(await cached(`mood.${date}`, () => pb.collection('mood_logs').getFirstListItem<MoodLog>(`${mine()} && ${range(date, date)}`).catch((e) => { if ((e as { status?: number }).status === 404) return null; throw e; })), getQueue(), date);
export async function saveMood(date: string, v: { mood: number; energy: number; hunger: number; tags: string[]; note: string }) {
  await write({ kind: 'mood.upsert', body: { user: uid(), date, ...v } });
  return { id: 'tmp_mood', user: uid(), date, ...v } as MoodLog;
}

// ---- body values
export const bodyValues = async (kind: BodyKind) => overlayList(await cached(`body.${kind}`, () => pb.collection('body_values').getFullList<BodyValue>({ filter: `${mine()} && ${pb.filter('kind = {:k}', { k: kind })}`, sort: 'date,created', batch: 200 })), getQueue(), 'body.create', 'body.delete', (b) => b.kind === kind);
export const addBodyValue = (v: { date: string; kind: BodyKind; systolic?: number; diastolic?: number; value?: number; unit: string; note?: string }) => write({ kind: 'body.create', tempId: newTempId(), body: { user: uid(), ...v } });
export const deleteBodyValue = (id: string) => write({ kind: 'body.delete', targetId: id });

// ---- recipes
export const recipesList = () => cached('recipes', () => pb.collection('recipes').getFullList<Recipe>({ filter: pb.filter('owner = "" || owner = {:u}', { u: uid() }), sort: '-created' }));
export const recipeImage = (r: Recipe) => (r.image ? pb.files.getURL(r, r.image, { thumb: '600x400' }) : undefined);
export const recipeThumb = (r: Recipe) => (r.image ? pb.files.getURL(r, r.image, { thumb: '200x200' }) : undefined);

/** Community photos for a recipe; null when the server has no such collection (the section then stays hidden). */
export const recipePhotos = (recipe: string) => pb.collection('recipe_photos').getFullList<RecipePhoto>({ filter: pb.filter('recipe = {:r}', { r: recipe }), sort: '-created' }).catch(() => null);
export async function addRecipePhoto(recipe: string, uri: string) {
  const fd = new FormData();
  fd.append('user', uid()); fd.append('recipe', recipe);
  fd.append('image', await filePart(uri), 'photo.jpg');
  return pb.collection('recipe_photos').create<RecipePhoto>(fd);
}
export const photoUrl = (p: RecipePhoto, thumb = '200x200') => pb.files.getURL(p, p.image, { thumb });

export const sumIngredients = (ing: Ingredient[], servings: number) => {
  const s = Math.max(1, servings);
  const t = ing.reduce((a, i) => ({ kcal: a.kcal + i.kcal, protein: a.protein + i.protein, carbs: a.carbs + i.carbs, fat: a.fat + i.fat, g: a.g + i.amount_g }), { kcal: 0, protein: 0, carbs: 0, fat: 0, g: 0 });
  return { kcal_serving: Math.round(t.kcal / s), protein_serving: +(t.protein / s).toFixed(1), carbs_serving: +(t.carbs / s).toFixed(1), fat_serving: +(t.fat / s).toFixed(1), grams_serving: Math.round(t.g / s) };
};

/** Cross-platform file part for multipart upload. */
export async function filePart(uri: string, name = 'photo.jpg', type = 'image/jpeg'): Promise<Blob> {
  if (Platform.OS === 'web') return await (await fetch(uri)).blob();
  return { uri, name, type } as unknown as Blob; // React Native FormData accepts this shape
}

// ---- insights
export const weeklyInsights = (from: string, to: string) => pb.send<Insights>('/api/morsel/ai/insights', { method: 'POST', body: { from, to } });

// ---- grocery
export async function addGrocery(items: { name: string; quantity: string; recipe?: string }[], household = '') {
  await Promise.all(items.map((i) => pb.collection('grocery_items').create({ user: uid(), checked: false, recipe: '', household, ...i })));
}
/** Mine plus, on servers with households, the shared items of my household (the server rules decide what is visible). */
export const groceries = () => pb.collection('grocery_items').getFullList<Grocery>({ sort: 'checked,created' });

// ---- weights / measures / water / fasts
export const weights = async () => overlayList(await cached('weights', () => pb.collection('weights').getFullList<{ id: string; date: string; kg: number }>({ filter: mine(), sort: 'date,created' })), getQueue(), 'weight.create', null);
export const lastWeightKg = async (fallback: number) => (await weights()).at(-1)?.kg ?? fallback;

export const weekDates = (center: string) => Array.from({ length: 7 }, (_, i) => addDays(center, i - 3));
export const todayStr = () => dateKey(new Date());

export const uploadImport = (format: ImportFormat, data: string) => pb.send<ImportResult>('/api/morsel/import', { method: 'POST', body: { format, data } });
