import { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Card, Chip, ErrorText, Field, H, Screen, Segmented, Sub } from '../components/ui';
import {
  Activity, GoalType, Sex, Units, ageFromBirthdate, bmr, calorieGoal, dateKey, defaultWater, lenIn, lenUnit, macroGrams,
  projectedGoalDate, tdee, weightIn, weightUnit,
} from '../lib/nutrition';
import { errMsg, pb, uid } from '../lib/pb';
import { useSession } from '../lib/session';
import { num } from '../lib/util';
import { useTheme } from '../theme';

const ACT: { key: Activity; label: string; sub: string }[] = [
  { key: 'sedentary', label: 'Mostly seated', sub: 'Desk job, little exercise' },
  { key: 'light', label: 'Lightly active', sub: 'Exercise 1-3 days a week' },
  { key: 'moderate', label: 'Moderately active', sub: 'Exercise 3-5 days a week' },
  { key: 'active', label: 'Very active', sub: 'Hard exercise 6-7 days a week' },
  { key: 'very_active', label: 'Athlete', sub: 'Physical job plus daily training' },
];
const PACES = [0.25, 0.5, 0.75, 1];

export default function Onboarding() {
  const t = useTheme();
  const { user, refresh } = useSession();
  const [step, setStep] = useState(0);
  const [units, setUnits] = useState<Units>('metric');
  const [sex, setSex] = useState<Sex>('female');
  const [birth, setBirth] = useState('1992-01-15');
  const [height, setHeight] = useState('');
  const [weight, setWeight] = useState('');
  const [activity, setActivity] = useState<Activity>('light');
  const [goal, setGoal] = useState<GoalType>('lose');
  const [goalW, setGoalW] = useState('');
  const [pace, setPace] = useState(0.5);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const kg = weightIn(num(weight), units);
  const cm = lenIn(num(height), units);
  const goalKg = goal === 'maintain' ? kg : weightIn(num(goalW), units);
  const rate = goal === 'maintain' ? 0 : pace;
  const bdOk = /^\d{4}-\d{2}-\d{2}$/.test(birth) && !isNaN(Date.parse(birth));
  const age = bdOk ? ageFromBirthdate(birth) : 0;

  const plan = useMemo(() => {
    if (!kg || !cm || !bdOk) return null;
    const maint = tdee(bmr(sex, kg, cm, age), activity);
    const kcal = calorieGoal(maint, goal, rate, sex);
    return { kcal, grams: macroGrams(kcal, { protein: 25, carbs: 50, fat: 25 }), date: goal === 'maintain' ? null : projectedGoalDate(kg, goalKg, rate) };
  }, [kg, cm, bdOk, age, sex, activity, goal, rate, goalKg]);

  const validGoal = goal === 'maintain' || (goalKg > 0 && (goal === 'lose' ? goalKg < kg : goalKg > kg));
  const valid = [true, bdOk && age >= 13 && age < 110, cm > 90 && cm < 250 && kg > 25 && kg < 400, true, true, validGoal, true][step];
  const last = 6;

  const finish = async () => {
    if (!plan) return;
    setBusy(true); setErr('');
    try {
      await pb.collection('users').update(uid(), {
        sex, birthdate: birth, height_cm: Math.round(cm), activity_level: activity, goal_type: goal, start_weight_kg: +kg.toFixed(1),
        goal_weight_kg: +goalKg.toFixed(1), weekly_rate_kg: rate, units, calorie_goal: plan.kcal, protein_pct: 25, carbs_pct: 50, fat_pct: 25,
        water_goal_ml: defaultWater(kg), onboarded: true,
      });
      await pb.collection('weights').create({ user: uid(), date: dateKey(new Date()), kg: +kg.toFixed(1) });
      await refresh();
    } catch (e) { setErr(errMsg(e)); setBusy(false); }
  };

  const Opt = ({ on, label, sub, onPress }: { on: boolean; label: string; sub?: string; onPress: () => void }) => (
    <Card onPress={onPress} style={{ borderWidth: 2, borderColor: on ? t.primary : 'transparent' }}>
      <Text style={{ color: t.text, fontWeight: '700', fontSize: 16 }}>{label}</Text>
      {sub ? <Sub>{sub}</Sub> : null}
    </Card>
  );

  const titles = ['Welcome', 'About you', 'Body', 'Activity', 'Your goal', 'Target', 'Your plan'];
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }}>
      <Screen footer={
        <View style={{ gap: 10 }}>
          <ErrorText>{err}</ErrorText>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {step > 0 ? <Button kind="soft" title="Back" onPress={() => setStep(step - 1)} style={{ flex: 1 }} /> : null}
            <Button title={step === last ? 'Start tracking' : 'Continue'} disabled={!valid || (step === last && !plan)} loading={busy} style={{ flex: 2 }}
              onPress={() => (step === last ? finish() : setStep(step + (step === 4 && goal === 'maintain' ? 2 : 1)))} />
          </View>
        </View>
      }>
        <View style={{ flexDirection: 'row', gap: 4 }}>
          {titles.map((_, i) => <View key={i} style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: i <= step ? t.primary : t.track }} />)}
        </View>
        <Text style={{ fontSize: 28, fontWeight: '800', color: t.text }}>{titles[step]}{step === 0 && user?.name ? `, ${user.name.split(' ')[0]}` : ''}</Text>

        {step === 0 ? (
          <>
            <Sub>A few quick questions let Morsel set a daily calorie target that fits you. You can change everything later.</Sub>
            <H>Units</H>
            <Segmented value={units} onChange={setUnits} options={[{ key: 'metric', label: 'kg / cm' }, { key: 'imperial', label: 'lb / in' }]} />
          </>
        ) : null}
        {step === 1 ? (
          <>
            <Segmented value={sex} onChange={setSex} options={[{ key: 'female', label: 'Female' }, { key: 'male', label: 'Male' }]} />
            <Field label="Birthdate (YYYY-MM-DD)" value={birth} onChangeText={setBirth} keyboardType="numbers-and-punctuation" />
            <Sub>Sex and age are used in the energy formula only.</Sub>
          </>
        ) : null}
        {step === 2 ? (
          <>
            <Field label="Height" suffix={lenUnit(units)} value={height} onChangeText={setHeight} keyboardType="decimal-pad" />
            <Field label="Current weight" suffix={weightUnit(units)} value={weight} onChangeText={setWeight} keyboardType="decimal-pad" />
          </>
        ) : null}
        {step === 3 ? ACT.map((a) => <Opt key={a.key} on={activity === a.key} label={a.label} sub={a.sub} onPress={() => setActivity(a.key)} />) : null}
        {step === 4 ? (
          <>
            <Opt on={goal === 'lose'} label="Lose weight" onPress={() => setGoal('lose')} />
            <Opt on={goal === 'maintain'} label="Maintain weight" onPress={() => setGoal('maintain')} />
            <Opt on={goal === 'gain'} label="Gain weight" onPress={() => setGoal('gain')} />
          </>
        ) : null}
        {step === 5 ? (
          <>
            <Field label="Goal weight" suffix={weightUnit(units)} value={goalW} onChangeText={setGoalW} keyboardType="decimal-pad" />
            {!validGoal && goalW ? <ErrorText>{goal === 'lose' ? 'Goal weight should be lower than your current weight' : 'Goal weight should be higher than your current weight'}</ErrorText> : null}
            <H>Pace per week</H>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {PACES.map((p) => <Chip key={p} active={pace === p} label={`${units === 'imperial' ? (p * 2.2046).toFixed(1) : p} ${weightUnit(units)}`} onPress={() => setPace(p)} />)}
            </View>
            <Sub>A gentle pace of 0.25 to 0.75 kg per week is easier to sustain.</Sub>
          </>
        ) : null}
        {step === 6 && plan ? (
          <>
            <Card style={{ alignItems: 'center', gap: 4 }}>
              <Sub>Daily calorie target</Sub>
              <Text style={{ fontSize: 56, fontWeight: '800', color: t.primary }}>{plan.kcal}</Text>
              <Sub>kcal per day</Sub>
            </Card>
            <Card>
              <H>Macro split 25 / 50 / 25</H>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ color: t.mint, fontWeight: '700' }}>Protein {plan.grams.protein} g</Text>
                <Text style={{ color: t.amber, fontWeight: '700' }}>Carbs {plan.grams.carbs} g</Text>
                <Text style={{ color: t.violet, fontWeight: '700' }}>Fat {plan.grams.fat} g</Text>
              </View>
            </Card>
            <Card>
              <H>Water</H><Text style={{ color: t.text }}>{defaultWater(kg)} ml a day</Text>
              {plan.date ? <Sub style={{ marginTop: 8 }}>At this pace you could reach your goal around {plan.date.toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })}. Estimates are a guide, not a promise.</Sub> : null}
            </Card>
          </>
        ) : null}
      </Screen>
    </SafeAreaView>
  );
}
