import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { Button, Card, Chip, ChipRow, ErrorText, Field, H, Screen, Segmented, Slider, Sub } from '../components/ui';
import {
  Activity, GoalType, Pcts, ageFromBirthdate, bmr, calorieGoal, macroGrams, rebalance, tdee, weightIn, weightOut, weightUnit,
} from '../lib/nutrition';
import { errMsg, pb, uid } from '../lib/pb';
import { useSession } from '../lib/session';
import { num } from '../lib/util';
import { macroColor, useTheme } from '../theme';

const GOALS: { key: GoalType; label: string }[] = [{ key: 'lose', label: 'Lose' }, { key: 'maintain', label: 'Maintain' }, { key: 'gain', label: 'Gain' }];
const ACT: [Activity, string][] = [['sedentary', 'Mostly seated'], ['light', 'Light'], ['moderate', 'Moderate'], ['active', 'Active'], ['very_active', 'Athlete']];

export default function Goals() {
  const t = useTheme();
  const router = useRouter();
  const { user, refresh } = useSession();
  const u = user!.units ?? 'metric';
  const [kcal, setKcal] = useState(String(user!.calorie_goal));
  const [p, setP] = useState<Pcts>({ protein: user!.protein_pct, carbs: user!.carbs_pct, fat: user!.fat_pct });
  const [goal, setGoal] = useState<GoalType>(user!.goal_type);
  const [act, setAct] = useState<Activity>(user!.activity_level);
  const [gw, setGw] = useState(String(weightOut(user!.goal_weight_kg, u)));
  const [rate, setRate] = useState(user!.weekly_rate_kg || 0.5);
  const [err, setErr] = useState('');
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
      if (c < 800 || c > 8000) throw new Error('Calorie goal should be between 800 and 8000');
      await pb.collection('users').update(uid(), {
        calorie_goal: c, protein_pct: p.protein, carbs_pct: p.carbs, fat_pct: p.fat, goal_type: goal, activity_level: act,
        goal_weight_kg: +weightIn(num(gw), u).toFixed(1), weekly_rate_kg: goal === 'maintain' ? 0 : rate,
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
    <Screen footer={<><ErrorText>{err}</ErrorText><Button title="Save" onPress={save} /></>} bottomInset>
      <Card style={{ gap: 12 }}>
        <H>Goal</H>
        <Segmented value={goal} onChange={setGoal} options={GOALS} />
        {goal !== 'maintain' ? (
          <>
            <Field label="Goal weight" suffix={weightUnit(u)} value={gw} onChangeText={setGw} keyboardType="decimal-pad" />
            <Sub>Weekly pace (kg)</Sub>
            <ChipRow>{[0.25, 0.5, 0.75, 1].map((r) => <Chip key={r} label={String(r)} active={rate === r} onPress={() => setRate(r)} />)}</ChipRow>
          </>
        ) : null}
        <Sub>Activity level</Sub>
        <ChipRow>{ACT.map(([k, l]) => <Chip key={k} label={l} active={act === k} onPress={() => setAct(k)} />)}</ChipRow>
      </Card>
      <Card style={{ gap: 12 }}>
        <H>Daily calories</H>
        <Field value={kcal} onChangeText={setKcal} suffix="kcal" keyboardType="number-pad" />
        <Button kind="soft" icon="calculator-outline" title="Recalculate from my profile" onPress={recalc} />
      </Card>
      <Card style={{ gap: 6 }}>
        <H right={<Sub>Total {p.protein + p.carbs + p.fat}%</Sub>}>Macros</H>
        <MS k="protein" label="Protein" /><MS k="carbs" label="Carbs" /><MS k="fat" label="Fat" />
      </Card>
    </Screen>
  );
}
