import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { Button, Card, Chip, ChipRow, Empty, ErrorText, H, Screen, Spinner, Sub } from '../components/ui';
import { useT } from '../i18n';
import { addEntry, mealIdeas } from '../lib/api';
import { errMsg } from '../lib/pb';
import { MEALS, mealLabel, type Meal } from '../lib/types';
import { notify, todayKey, useLoad } from '../lib/util';
import { macroColor, space, useTheme } from '../theme';

export default function Ideas() {
  const t = useTheme();
  const tr = useT();
  const router = useRouter();
  const p = useLocalSearchParams<{ meal?: Meal; date?: string }>();
  const date = p.date || todayKey();
  const [meal, setMeal] = useState<Meal | ''>(p.meal ?? '');
  const { data, loading, error, reload } = useLoad(() => mealIdeas(date, meal || undefined), [date, meal]);
  const [err, setErr] = useState('');
  const logTo: Meal = meal || 'snack';

  const log = async (e: { name: string; kcal: number; protein: number; carbs: number; fat: number; recipe?: string }) => {
    setErr('');
    try {
      await addEntry({ date, meal: logTo, name: e.name, amount_g: 0, kcal: Math.round(e.kcal), protein: e.protein, carbs: e.carbs, fat: e.fat, recipe: e.recipe });
      notify(tr('ideas.logged', { meal: mealLabel(logTo) }));
      router.back();
    } catch (x) { setErr(errMsg(x)); }
  };
  const rem = data?.remaining;
  return (
    <Screen>
      <ChipRow>
        <Chip label={tr('ideas.any')} active={!meal} onPress={() => setMeal('')} />
        {MEALS.map((m) => <Chip key={m.key} label={mealLabel(m.key)} active={meal === m.key} onPress={() => setMeal(m.key)} />)}
      </ChipRow>
      {rem ? (
        <Card style={{ gap: space.sm }}>
          <H>{tr('ideas.remaining')}</H>
          <Text style={{ color: t.text, fontSize: 28, fontWeight: '800' }}>{Math.round(rem.kcal)} <Text style={{ fontSize: 15, color: t.sub }}>kcal</Text></Text>
          <View style={{ flexDirection: 'row', gap: space.lg }}>
            <Text style={{ color: macroColor.protein, fontWeight: '700' }}>P {Math.round(rem.protein)} g</Text>
            <Text style={{ color: macroColor.carbs, fontWeight: '700' }}>C {Math.round(rem.carbs)} g</Text>
            <Text style={{ color: macroColor.fat, fontWeight: '700' }}>F {Math.round(rem.fat)} g</Text>
          </View>
        </Card>
      ) : null}
      <ErrorText>{err}</ErrorText>
      {loading && !data ? <Spinner /> : error && !data ? (
        <><ErrorText>{error}</ErrorText><Button kind="soft" title={tr('common.retry')} onPress={reload} /></>
      ) : (
        <>
          {data?.recipes.length ? <H>{tr('ideas.recipes')}</H> : null}
          {data?.recipes.map((r) => (
            <Card key={r.id} onPress={() => router.push({ pathname: '/recipe/[id]', params: { id: r.id } })} style={{ gap: 6 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Text style={{ flex: 1, color: t.text, fontSize: 16, fontWeight: '700' }}>{r.name}</Text>
                <Button kind="soft" icon="add" title={tr('ideas.log')} onPress={() => log({ name: r.name, kcal: r.kcal_serving, protein: r.protein_serving, carbs: r.carbs_serving, fat: r.fat_serving, recipe: r.id })} style={{ paddingVertical: 8 }} />
              </View>
              <Sub>{Math.round(r.kcal_serving)} kcal  ·  P {Math.round(r.protein_serving)}  C {Math.round(r.carbs_serving)}  F {Math.round(r.fat_serving)}</Sub>
            </Card>
          ))}
          {data?.ai_suggestions?.length ? (
            <>
              <H right={<Ionicons name="sparkles" size={16} color={t.primary} />}>{tr('ideas.ai')}</H>
              {data.ai_suggestions.map((s, i) => (
                <Card key={i} style={{ gap: 6 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Text style={{ flex: 1, color: t.text, fontSize: 16, fontWeight: '700' }}>{s.name}</Text>
                    <Button kind="soft" icon="add" title={tr('ideas.log')} onPress={() => log(s)} style={{ paddingVertical: 8 }} />
                  </View>
                  {s.description ? <Text style={{ color: t.text, lineHeight: 20 }}>{s.description}</Text> : null}
                  <Sub>{Math.round(s.kcal)} kcal  ·  P {Math.round(s.protein)}  C {Math.round(s.carbs)}  F {Math.round(s.fat)}</Sub>
                </Card>
              ))}
              <Sub>{tr('ideas.aiNote')}</Sub>
            </>
          ) : null}
          {!data?.recipes.length && !data?.ai_suggestions?.length ? <Empty icon="bulb-outline" text={tr('ideas.empty')} /> : null}
        </>
      )}
    </Screen>
  );
}
