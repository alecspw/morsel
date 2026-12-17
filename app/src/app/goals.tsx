import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { useT } from '../i18n';
import { DEFAULT_STEP_GOAL } from '../lib/nutrition';
import { Button, Card, Chip, ChipRow, ErrorText, Field, H, Screen, Segmented, Slider, Sub } from '../components/ui';
import {
  Activity, DIET_SPLIT, DIET_TYPES, DEFAULT_MEAL_SPLIT, DietType, GoalType, MealSplit, Pcts, asDiet, ageFromBirthdate, bmr, calorieGoal, macroGrams, mealBudget, parseMealSplit, rebalance, tdee, weightIn, weightOut, weightUnit,
} from '../lib/nutrition';
import { errMsg, pb, uid } from '../lib/pb';
import { useSession } from '../lib/session';
import { MEALS, mealLabel } from '../lib/types';
import { num } from '../lib/util';
import { macroColor, useTheme } from '../theme';

const GOALS: GoalType[] = ['lose', 'maintain', 'gain'];
const ACT: Activity[] = ['sedentary', 'light', 'moderate', 'active', 'very_active'];

export default function Goals() {
  const t = useTheme();
  const tr = useT();
  const router = useRouter();
  const { user, refresh } = useSession();
  const u = user!.units ?? 'metric';
  const [kcal, setKcal] = useState(String(user!.calorie_goal));
  const [p, setP] = useState<Pcts>({ protein: user!.protein_pct, carbs: user!.carbs_pct, fat: user!.fat_pct });
  const [goal, setGoal] = useState<GoalType>(user!.goal_type);
  const [act, setAct] = useState<Activity>(user!.activity_level);
  const [gw, setGw] = useState(String(weightOut(user!.goal_weight_kg, u)));
  const [rate, setRate] = useState(user!.weekly_rate_kg || 0.5);
  const [steps, setSteps] = useState(String(user!.step_goal || DEFAULT_STEP_GOAL));
  const [diet, setDiet] = useState<DietType>(asDiet(user!.diet_type));
  const [keep, setKeep] = useState(true);
  const [split, setSplit] = useState<MealSplit>(parseMealSplit(user!.meal_split) ?? DEFAULT_MEAL_SPLIT);
  const [useSplit, setUseSplit] = useState(!!parseMealSplit(user!.meal_split));
  const [err, setErr] = useState('');
  const pickDiet = (d: DietType) => { setDiet(d); if (!keep) setP(DIET_SPLIT[d]); };
  const g = macroGrams(num(kcal), p);

  const recalc = async () => {
    // Uses the most recent logged weight, falling back to the starting weight.
    const last = (await pb.collection('weights').getList(1, 1, { filter: pb.filter('user = {:u}', { u: uid() }), sort: '-date,-created' })).items[0];
    const kg = (last?.kg as number | undefined) ?? user!.start_weight_kg;
    const maint = tdee(bmr(user!.sex, kg, user!.height_cm, ageFromBirthdate(user!.birthdate)), act);
    setKcal(String(calorieGoal(maint, goal, goal === 'maintain' ? 0 : rate, user!.sex)));
  };
  const save = async () => {
    try {
      const c = Math.round(num(kcal));
      if (c < 800 || c > 8000) throw new Error(tr('goals.calRange'));
      const sg = Math.round(num(steps));
      if (sg < 1000 || sg > 50000) throw new Error(tr('goals.stepRange'));
      await pb.collection('users').update(uid(), {
        calorie_goal: c, protein_pct: p.protein, carbs_pct: p.carbs, fat_pct: p.fat, goal_type: goal, activity_level: act,
        goal_weight_kg: +weightIn(num(gw), u).toFixed(1), weekly_rate_kg: goal === 'maintain' ? 0 : rate, step_goal: sg, diet_type: diet, meal_split: useSplit ? split : null,
      });
      await refresh(); router.back();
    } catch (e) { setErr(errMsg(e)); }
  };
  const MS = ({ k, label }: { k: keyof Pcts; label: string }) => (
    <View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={{ color: macroColor[k], fontWeight: '700' }}>{label}</Text>
        <Text style={{ color: t.text, fontWeight: '700' }}>{p[k]}%  ·  {g[k]} g</Text>
      </View>
      <Slider value={p[k]} onChange={(v) => setP(rebalance(p, k, v))} color={macroColor[k]} />
    </View>
  );

  return (
    <Screen footer={<><ErrorText>{err}</ErrorText><Button title={tr('common.save')} onPress={save} /></>} bottomInset>
      <Card style={{ gap: 12 }}>
        <H>{tr('goals.goal')}</H>
        <Segmented value={goal} onChange={setGoal} options={GOALS.map((k) => ({ key: k, label: tr(`goals.${k}`) }))} />
        {goal !== 'maintain' ? (
          <>
            <Field label={tr('goals.goalWeight')} suffix={weightUnit(u)} value={gw} onChangeText={setGw} keyboardType="decimal-pad" />
            <Sub>{tr('goals.pace')}</Sub>
            <ChipRow>{[0.25, 0.5, 0.75, 1].map((r) => <Chip key={r} label={String(r)} active={rate === r} onPress={() => setRate(r)} />)}</ChipRow>
          </>
        ) : null}
        <Sub>{tr('goals.activityLevel')}</Sub>
        <ChipRow>{ACT.map((k) => <Chip key={k} label={tr(`goals.${k}`)} active={act === k} onPress={() => setAct(k)} />)}</ChipRow>
      </Card>
      <Card style={{ gap: 12 }}>
        <H>{tr('goals.dailyCalories')}</H>
        <Field value={kcal} onChangeText={setKcal} suffix="kcal" keyboardType="number-pad" />
        <Button kind="soft" icon="calculator-outline" title={tr('goals.recalc')} onPress={recalc} />
      </Card>
      <Card style={{ gap: 6 }}>
        <H right={<Sub>{tr('goals.total', { n: p.protein + p.carbs + p.fat })}</Sub>}>{tr('goals.macros')}</H>
        <MS k="protein" label={tr('common.protein')} /><MS k="carbs" label={tr('common.carbs')} /><MS k="fat" label={tr('common.fat')} />
      </Card>
      <Card style={{ gap: 12 }}>
        <H>{tr('diet.title')}</H>
        <ChipRow>{DIET_TYPES.map((d) => <Chip key={d} label={tr(`diet.${d}`)} active={diet === d} onPress={() => pickDiet(d)} />)}</ChipRow>
        <Sub>{tr(`diet.${diet}Desc`)}</Sub>
        <Sub>{tr('diet.split', { p: DIET_SPLIT[diet].protein, c: DIET_SPLIT[diet].carbs, f: DIET_SPLIT[diet].fat })}</Sub>
        <ChipRow>
          <Chip label={tr('diet.keep')} icon={keep ? 'checkmark' : undefined} active={keep} onPress={() => setKeep(true)} />
          <Chip label={tr('diet.apply')} active={!keep} onPress={() => { setKeep(false); setP(DIET_SPLIT[diet]); }} />
        </ChipRow>
      </Card>
      <Card style={{ gap: 6 }}>
        <H right={useSplit ? <Sub>{tr('goals.total', { n: MEALS.reduce((a, m) => a + split[m.key], 0) })}</Sub> : undefined}>{tr('mealsplit.title')}</H>
        <ChipRow>
          <Chip label={tr('mealsplit.off')} active={!useSplit} onPress={() => setUseSplit(false)} />
          <Chip label={tr('mealsplit.on')} active={useSplit} onPress={() => setUseSplit(true)} />
        </ChipRow>
        <Sub>{tr('mealsplit.hint')}</Sub>
        {useSplit ? MEALS.map((m) => (
          <View key={m.key}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={{ color: t.text, fontWeight: '700' }}>{mealLabel(m.key)}</Text>
              <Text style={{ color: t.text, fontWeight: '700' }}>{split[m.key]}%  ·  {mealBudget(num(kcal), split, m.key)} kcal</Text>
            </View>
            <Slider value={split[m.key]} onChange={(v) => setSplit(rebalance(split, m.key, v))} />
          </View>
        )) : null}
      </Card>
      <Card style={{ gap: 12 }}>
        <H>{tr('goals.steps')}</H>
        <Field label={tr('goals.stepGoal')} value={steps} onChangeText={setSteps} keyboardType="number-pad" />
      </Card>
    </Screen>
  );
}
