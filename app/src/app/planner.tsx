import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Image } from 'react-native';
import { Button, Card, IconBtn, Screen, Spinner, Stepper, Sub } from '../components/ui';
import { loc, useT } from '../i18n';
import { recipeThumb } from '../lib/api';
import { addDays, dateKey, parseKey, weekStart } from '../lib/nutrition';
import { addPlanToGrocery, completePlan, planWeek, removePlan, setServings } from '../lib/planner';
import { errMsg } from '../lib/pb';
import { MEALS, mealLabel, type PlanItem } from '../lib/types';
import { notify, useLoad } from '../lib/util';
import { space, useTheme } from '../theme';

export default function Planner() {
  const t = useTheme();
  const tr = useT();
  const router = useRouter();
  const today = dateKey(new Date());
  const [start, setStart] = useState(weekStart(today));
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const { data, loading, reload } = useLoad(() => planWeek(start, days[6]), [start]);
  const fmt = (k: string) => parseKey(k).toLocaleDateString(loc(), { day: 'numeric', month: 'short' });

  const run = async (f: () => Promise<unknown>) => { try { await f(); reload(); } catch (e) { notify(errMsg(e)); } };
  const groceries = async () => {
    try {
      const n = await addPlanToGrocery(data ?? []);
      notify(n ? tr('planner.groceryAdded', { n }) : tr('planner.groceryNone'));
    } catch (e) { notify(errMsg(e)); }
  };

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <IconBtn icon="chevron-back" label={tr('planner.prevWeek')} onPress={() => setStart(addDays(start, -7))} />
        <Text style={{ color: t.text, fontSize: 16, fontWeight: '700' }}>{tr('planner.weekOf', { from: fmt(start), to: fmt(days[6]) })}</Text>
        <IconBtn icon="chevron-forward" label={tr('planner.nextWeek')} onPress={() => setStart(addDays(start, 7))} />
      </View>

      {loading && !data ? <Spinner /> : days.map((d) => (
        <Card key={d} style={{ gap: space.md, borderWidth: d === today ? 2 : undefined, borderColor: d === today ? t.primary : undefined }}>
          <Text style={{ color: d === today ? t.primary : t.text, fontSize: 16, fontWeight: '800' }}>{parseKey(d).toLocaleDateString(loc(), { weekday: 'long', day: 'numeric', month: 'short' })}</Text>
          {MEALS.map((m) => {
            const items = (data ?? []).filter((p) => p.date.slice(0, 10) === d && p.meal === m.key);
            return (
              <View key={m.key} style={{ gap: 6 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Ionicons name={m.icon as never} size={16} color={t.sub} />
                  <Text style={{ flex: 1, color: t.sub, fontWeight: '700', fontSize: 13 }}>{mealLabel(m.key)}</Text>
                  <Pressable hitSlop={8} accessibilityLabel={tr('planner.addRecipe')} onPress={() => router.push({ pathname: '/plan-add', params: { date: d, meal: m.key } })}>
                    <Ionicons name="add-circle" size={26} color={t.primary} />
                  </Pressable>
                </View>
                {items.length ? items.map((p) => <PlanRow key={p.id} p={p} onServings={(n) => run(() => setServings(p.id, n))} onDone={() => run(() => completePlan(p))} onRemove={() => run(() => removePlan(p.id))} />) : <Sub>{tr('planner.empty')}</Sub>}
              </View>
            );
          })}
        </Card>
      ))}
      <Button kind="soft" icon="cart-outline" title={tr('planner.groceryWeek')} onPress={groceries} disabled={!data?.length} />
    </Screen>
  );
}

function PlanRow({ p, onServings, onDone, onRemove }: { p: PlanItem; onServings: (n: number) => void; onDone: () => void; onRemove: () => void }) {
  const t = useTheme();
  const tr = useT();
  const r = p.expand?.recipe;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: t.cardAlt, borderRadius: 14, padding: 10, opacity: p.done ? 0.65 : 1 }}>
      <Pressable hitSlop={8} accessibilityLabel={p.done ? tr('planner.done') : tr('planner.markDone')} disabled={p.done || !r} onPress={onDone}>
        <Ionicons name={p.done ? 'checkmark-circle' : 'ellipse-outline'} size={28} color={p.done ? t.mint : t.sub} />
      </Pressable>
      {r && recipeThumb(r) ? <Image source={{ uri: recipeThumb(r) }} style={{ width: 36, height: 36, borderRadius: 10 }} /> : null}
      <View style={{ flex: 1 }}>
        <Text style={{ color: t.text, fontWeight: '600', textDecorationLine: p.done ? 'line-through' : 'none' }} numberOfLines={1}>{r?.name ?? '?'}</Text>
        {r ? <Sub>{tr('diary.kcalN', { n: Math.round(r.kcal_serving * p.servings) })}</Sub> : null}
      </View>
      {p.done ? null : <Stepper label={String(p.servings)} onMinus={() => p.servings > 0.5 && onServings(p.servings - 0.5)} onPlus={() => onServings(p.servings + 0.5)} />}
      <Pressable hitSlop={8} accessibilityLabel={tr('planner.remove')} onPress={onRemove}><Ionicons name="close" size={18} color={t.sub} /></Pressable>
    </View>
  );
}
