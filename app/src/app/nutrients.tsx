import { useLocalSearchParams } from 'expo-router';
import { Text, View } from 'react-native';
import { Card, Divider, Empty, H, Screen, Spinner, Sub } from '../components/ui';
import { MacroBar } from '../components/charts';
import { useT } from '../i18n';
import { dayData } from '../lib/api';
import { NUTRIENT_REF, macroGrams, nutrientStatus, satfatLimitG, r1, type NutrientStatus } from '../lib/nutrition';
import { useSession } from '../lib/session';
import { MEALS, mealLabel, type Entry } from '../lib/types';
import { todayKey, useLoad } from '../lib/util';
import { macroColor, useTheme } from '../theme';

const sum = (list: Entry[], k: 'kcal' | 'protein' | 'carbs' | 'fat' | 'sugar' | 'fiber' | 'satfat' | 'salt') => list.reduce((a, e) => a + (e[k] ?? 0), 0);

export default function Nutrients() {
  const t = useTheme();
  const tr = useT();
  const { user } = useSession();
  const { date } = useLocalSearchParams<{ date?: string }>();
  const day = date || todayKey();
  const { data, loading } = useLoad(() => dayData(day), [day]);
  if (!user) return null;
  if (loading && !data) return <Spinner />;
  const entries = data?.entries ?? [];
  const goal = user.calorie_goal || 2000;
  const mg = macroGrams(goal, { protein: user.protein_pct, carbs: user.carbs_pct, fat: user.fat_pct });
  const color: Record<NutrientStatus, string> = { good: t.mint, near: t.amber, over: t.red, low: t.blue };

  const rows: { label: string; value: number; ref: number; kind: 'min' | 'max'; refText: string }[] = [
    { label: tr('nutrients.fiber'), value: sum(entries, 'fiber'), ref: NUTRIENT_REF.fiberMinG, kind: 'min', refText: tr('nutrients.target', { v: NUTRIENT_REF.fiberMinG }) },
    { label: tr('nutrients.sugar'), value: sum(entries, 'sugar'), ref: NUTRIENT_REF.sugarMaxG, kind: 'max', refText: tr('nutrients.limit', { v: NUTRIENT_REF.sugarMaxG }) },
    { label: tr('nutrients.satfat'), value: sum(entries, 'satfat'), ref: satfatLimitG(goal), kind: 'max', refText: tr('nutrients.limit', { v: satfatLimitG(goal) }) },
    { label: tr('nutrients.salt'), value: sum(entries, 'salt'), ref: NUTRIENT_REF.saltMaxG, kind: 'max', refText: tr('nutrients.limit', { v: NUTRIENT_REF.saltMaxG }) },
  ];

  return (
    <Screen>
      <Card>
        <H right={<Sub>{Math.round(sum(entries, 'kcal'))} / {goal} {tr('common.kcal')}</Sub>}>{tr('nutrients.macros')}</H>
        <View style={{ flexDirection: 'row', gap: 16 }}>
          <MacroBar label={tr('common.protein')} value={sum(entries, 'protein')} goal={mg.protein} color={macroColor.protein} />
          <MacroBar label={tr('common.carbs')} value={sum(entries, 'carbs')} goal={mg.carbs} color={macroColor.carbs} />
          <MacroBar label={tr('common.fat')} value={sum(entries, 'fat')} goal={mg.fat} color={macroColor.fat} />
        </View>
      </Card>

      <Card style={{ gap: 14 }}>
        <H>{tr('nutrients.more')}</H>
        {rows.map((r) => {
          const s = nutrientStatus(r.kind, r.value, r.ref);
          return (
            <View key={r.label} style={{ gap: 6 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ color: t.text, fontWeight: '700' }}>{r.label}</Text>
                <Text style={{ color: t.text, fontWeight: '700' }}>{r1(r.value)} g</Text>
              </View>
              <View style={{ height: 8, borderRadius: 4, backgroundColor: t.track, overflow: 'hidden' }}>
                <View style={{ width: `${Math.min(1, r.ref ? r.value / r.ref : 0) * 100}%`, height: 8, backgroundColor: color[s] }} />
              </View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Sub>{r.refText}</Sub>
                <Text style={{ color: color[s], fontSize: 13, fontWeight: '700' }}>{tr(`nutrients.${s}`)}</Text>
              </View>
            </View>
          );
        })}
        <Sub>{tr('nutrients.note')}</Sub>
      </Card>

      <Card>
        <H>{tr('nutrients.byMeal')}</H>
        {entries.length ? MEALS.map((m, i) => {
          const list = entries.filter((e) => e.meal === m.key);
          return (
            <View key={m.key}>
              {i ? <Divider /> : null}
              <View style={{ paddingVertical: 10, gap: 2 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text style={{ color: t.text, fontWeight: '700' }}>{mealLabel(m.key)}</Text>
                  <Text style={{ color: t.text, fontWeight: '700' }}>{tr('diary.kcalN', { n: Math.round(sum(list, 'kcal')) })}</Text>
                </View>
                <Sub>{tr('common.protein')} {Math.round(sum(list, 'protein'))} g  ·  {tr('common.carbs')} {Math.round(sum(list, 'carbs'))} g  ·  {tr('common.fat')} {Math.round(sum(list, 'fat'))} g</Sub>
                <Sub>{tr('nutrients.fiber')} {r1(sum(list, 'fiber'))} g  ·  {tr('nutrients.sugar')} {r1(sum(list, 'sugar'))} g  ·  {tr('nutrients.satfat')} {r1(sum(list, 'satfat'))} g  ·  {tr('nutrients.salt')} {r1(sum(list, 'salt'))} g</Sub>
              </View>
            </View>
          );
        }) : <Empty icon="nutrition-outline" text={tr('nutrients.empty')} />}
      </Card>
    </Screen>
  );
}
