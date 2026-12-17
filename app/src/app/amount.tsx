import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { MacroDots, Ring } from '../components/charts';
import { Button, Card, Chip, ChipRow, ErrorText, Field, H, Screen, Segmented, Sub } from '../components/ui';
import { addEntry, ensureFood, isFavorite, toggleFavorite } from '../lib/api';
import { useT } from '../i18n';
import { gToOz, ozToG, r1, scaleExtras, scaleFood } from '../lib/nutrition';
import { errMsg, pb } from '../lib/pb';
import { useSession } from '../lib/session';
import { MEALS, mealLabel, type Entry, type Food, type Meal } from '../lib/types';
import { num, todayKey } from '../lib/util';
import { macroColor, useTheme } from '../theme';

type Unit = 'g' | 'serving' | 'oz';

export default function Amount() {
  const t = useTheme();
  const tr = useT();
  const router = useRouter();
  const { user } = useSession();
  const p = useLocalSearchParams<{ food?: string; entry?: string; meal?: Meal; date?: string }>();
  const entry: Entry | null = p.entry ? JSON.parse(p.entry) : null;
  const [food, setFood] = useState<Food | null>(p.food ? JSON.parse(p.food) : null);
  const [meal, setMeal] = useState<Meal>(entry?.meal ?? p.meal ?? 'breakfast');
  const [unit, setUnit] = useState<Unit>('g');
  const [val, setVal] = useState('100');
  const [fav, setFav] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  // Editing an entry: rebuild per-100g values from the stored totals (recipe entries scale the same way).
  useEffect(() => {
    if (!entry) return;
    const k = entry.amount_g > 0 ? 100 / entry.amount_g : 0;
    setFood({ id: entry.food || undefined, name: entry.name, kcal_100g: entry.kcal * k, protein_100g: entry.protein * k, carbs_100g: entry.carbs * k, fat_100g: entry.fat * k, sugar_100g: (entry.sugar ?? 0) * k, fiber_100g: (entry.fiber ?? 0) * k, satfat_100g: (entry.satfat ?? 0) * k, salt_100g: (entry.salt ?? 0) * k });
    setVal(String(Math.round(entry.amount_g)));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!entry && food) setVal(String(food.serving_g ? 1 : 100)), setUnit(food.serving_g ? 'serving' : 'g'); }, [!!food]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (food?.id) isFavorite('food', food.id).then(setFav).catch(() => {}); }, [food?.id]);

  if (!food) return null;
  const grams = unit === 'g' ? num(val) : unit === 'oz' ? ozToG(num(val)) : num(val) * (food.serving_g ?? 100);
  const m = { ...scaleFood(food, grams), ...scaleExtras(food, grams) };
  const goal = user?.calorie_goal || 2000;
  const units: { key: Unit; label: string }[] = [{ key: 'g', label: tr('amount.grams') }, ...(food.serving_g ? [{ key: 'serving' as Unit, label: food.serving_label || tr('amount.serving') }] : []), ...(user?.units === 'imperial' ? [{ key: 'oz' as Unit, label: tr('amount.ounces') }] : [])];
  const switchUnit = (u: Unit) => { // keep the same quantity when changing unit
    const g = grams;
    setUnit(u);
    setVal(String(u === 'g' ? Math.round(g) : u === 'oz' ? r1(gToOz(g)) : r1(g / (food.serving_g ?? 100))));
  };

  const save = async () => {
    setBusy(true); setErr('');
    try {
      if (entry) {
        await pb.collection('diary_entries').update(entry.id, { meal, amount_g: grams, ...m });
      } else {
        await addEntry({ date: p.date || todayKey(), meal, food: await ensureFood(food), name: food.name, amount_g: grams, ...m });
      }
      router.dismissAll();
    } catch (e) { setErr(errMsg(e)); setBusy(false); }
  };
  const onFav = async () => {
    const id = food.id ?? (await ensureFood(food));
    if (!id) return;
    setFood({ ...food, id });
    setFav(await toggleFavorite('food', id));
  };

  return (
    <Screen footer={<><ErrorText>{err}</ErrorText><Button title={entry ? tr('amount.saveChanges') : tr('amount.addTo', { meal: mealLabel(meal) })} onPress={save} loading={busy} disabled={grams <= 0} /></>} bottomInset>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 24, fontWeight: '800', color: t.text }}>{food.name}</Text>
          {food.brand ? <Sub>{food.brand}</Sub> : null}
        </View>
        <Pressable onPress={onFav} hitSlop={10}><Ionicons name={fav ? 'heart' : 'heart-outline'} size={28} color={fav ? t.red : t.sub} /></Pressable>
      </View>
      <ChipRow>{MEALS.map((x) => <Chip key={x.key} label={mealLabel(x.key)} active={meal === x.key} onPress={() => setMeal(x.key)} />)}</ChipRow>
      <Card style={{ gap: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
          <Ring size={120} stroke={11} progress={m.kcal / goal}>
            <Text style={{ fontSize: 26, fontWeight: '800', color: t.text }}>{m.kcal}</Text><Sub>{tr('common.kcal')}</Sub>
          </Ring>
          <View style={{ flex: 1, gap: 8 }}>
            <Macro label={tr('common.protein')} v={m.protein} c={macroColor.protein} />
            <Macro label={tr('common.carbs')} v={m.carbs} c={macroColor.carbs} />
            <Macro label={tr('common.fat')} v={m.fat} c={macroColor.fat} />
          </View>
        </View>
        {units.length > 1 ? <Segmented value={unit} onChange={switchUnit} options={units} /> : null}
        <Field label={unit === 'g' ? tr('amount.amountG') : unit === 'oz' ? tr('amount.amountOz') : tr('amount.numberOf', { what: food.serving_label || tr('amount.servings') })} value={val} onChangeText={setVal} keyboardType="decimal-pad" />
        {unit !== 'g' ? <Sub>= {Math.round(grams)} g</Sub> : null}
      </Card>
      <Card>
        <H>{tr('amount.per100')}</H>
        <MacroDots p={food.protein_100g} c={food.carbs_100g} f={food.fat_100g} />
        <Sub style={{ marginTop: 6 }}>{Math.round(food.kcal_100g)} kcal{food.sugar_100g ? `  ·  ${tr('amount.sugar')} ${r1(food.sugar_100g)} g` : ''}{food.fiber_100g ? `  ·  ${tr('amount.fiber')} ${r1(food.fiber_100g)} g` : ''}{food.satfat_100g ? `  ·  ${tr('amount.satfat')} ${r1(food.satfat_100g)} g` : ''}{food.salt_100g ? `  ·  ${tr('amount.salt')} ${r1(food.salt_100g)} g` : ''}</Sub>
      </Card>
    </Screen>
  );
}

function Macro({ label, v, c }: { label: string; v: number; c: string }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: c }} />
      <Text style={{ flex: 1, color: t.sub }}>{label}</Text>
      <Text style={{ color: t.text, fontWeight: '700' }}>{v} g</Text>
    </View>
  );
}
