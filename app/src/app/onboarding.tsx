import { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { loc, useT } from '../i18n';
import { Button, Card, Chip, ErrorText, Field, H, Screen, Segmented, Sub } from '../components/ui';
import {
  Activity, GoalType, Sex, Units, ageFromBirthdate, bmr, calorieGoal, dateKey, defaultWater, lenIn, lenUnit, macroGrams,
  projectedGoalDate, tdee, weightIn, weightUnit,
} from '../lib/nutrition';
import { errMsg, pb, uid } from '../lib/pb';
import { useSession } from '../lib/session';
import { num } from '../lib/util';
import { useTheme } from '../theme';

const ACT: { key: Activity; label: Parameters<ReturnType<typeof useT>>[0]; sub: Parameters<ReturnType<typeof useT>>[0] }[] = [
  { key: 'sedentary', label: 'onb.seated', sub: 'onb.seatedSub' },
  { key: 'light', label: 'onb.light', sub: 'onb.lightSub' },
  { key: 'moderate', label: 'onb.moderate', sub: 'onb.moderateSub' },
  { key: 'active', label: 'onb.active', sub: 'onb.activeSub' },
  { key: 'very_active', label: 'onb.athlete', sub: 'onb.athleteSub' },
];
const PACES = [0.25, 0.5, 0.75, 1];

export default function Onboarding() {
  const t = useTheme();
  const tr = useT();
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

  const titles = [tr('onb.welcome'), tr('onb.aboutYou'), tr('onb.body'), tr('onb.activity'), tr('onb.yourGoal'), tr('onb.target'), tr('onb.plan')];
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }}>
      <Screen footer={
        <View style={{ gap: 10 }}>
          <ErrorText>{err}</ErrorText>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {step > 0 ? <Button kind="soft" title={tr('common.back')} onPress={() => setStep(step - 1)} style={{ flex: 1 }} /> : null}
            <Button title={step === last ? tr('onb.start') : tr('common.continue')} disabled={!valid || (step === last && !plan)} loading={busy} style={{ flex: 2 }}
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
            <Sub>{tr('onb.intro')}</Sub>
            <H>{tr('onb.units')}</H>
            <Segmented value={units} onChange={setUnits} options={[{ key: 'metric', label: 'kg / cm' }, { key: 'imperial', label: 'lb / in' }]} />
          </>
        ) : null}
        {step === 1 ? (
          <>
            <Segmented value={sex} onChange={setSex} options={[{ key: 'female', label: tr('onb.female') }, { key: 'male', label: tr('onb.male') }]} />
            <Field label={tr('onb.birth')} value={birth} onChangeText={setBirth} keyboardType="numbers-and-punctuation" />
            <Sub>{tr('onb.sexNote')}</Sub>
          </>
        ) : null}
        {step === 2 ? (
          <>
            <Field label={tr('onb.height')} suffix={lenUnit(units)} value={height} onChangeText={setHeight} keyboardType="decimal-pad" />
            <Field label={tr('onb.curWeight')} suffix={weightUnit(units)} value={weight} onChangeText={setWeight} keyboardType="decimal-pad" />
          </>
        ) : null}
        {step === 3 ? ACT.map((a) => <Opt key={a.key} on={activity === a.key} label={tr(a.label)} sub={tr(a.sub)} onPress={() => setActivity(a.key)} />) : null}
        {step === 4 ? (
          <>
            <Opt on={goal === 'lose'} label={tr('onb.lose')} onPress={() => setGoal('lose')} />
            <Opt on={goal === 'maintain'} label={tr('onb.maintain')} onPress={() => setGoal('maintain')} />
            <Opt on={goal === 'gain'} label={tr('onb.gain')} onPress={() => setGoal('gain')} />
          </>
        ) : null}
        {step === 5 ? (
          <>
            <Field label={tr('onb.goalWeight')} suffix={weightUnit(units)} value={goalW} onChangeText={setGoalW} keyboardType="decimal-pad" />
            {!validGoal && goalW ? <ErrorText>{goal === 'lose' ? tr('onb.goalLower') : tr('onb.goalHigher')}</ErrorText> : null}
            <H>{tr('onb.pace')}</H>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {PACES.map((p) => <Chip key={p} active={pace === p} label={`${units === 'imperial' ? (p * 2.2046).toFixed(1) : p} ${weightUnit(units)}`} onPress={() => setPace(p)} />)}
            </View>
            <Sub>{tr('onb.paceNote')}</Sub>
          </>
        ) : null}
        {step === 6 && plan ? (
          <>
            <Card style={{ alignItems: 'center', gap: 4 }}>
              <Sub>{tr('onb.dailyTarget')}</Sub>
              <Text style={{ fontSize: 56, fontWeight: '800', color: t.primary }}>{plan.kcal}</Text>
              <Sub>{tr('onb.kcalDay')}</Sub>
            </Card>
            <Card>
              <H>{tr('onb.split')}</H>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ color: t.mint, fontWeight: '700' }}>{tr('common.protein')} {plan.grams.protein} g</Text>
                <Text style={{ color: t.amber, fontWeight: '700' }}>{tr('common.carbs')} {plan.grams.carbs} g</Text>
                <Text style={{ color: t.violet, fontWeight: '700' }}>{tr('common.fat')} {plan.grams.fat} g</Text>
              </View>
            </Card>
            <Card>
              <H>{tr('onb.water')}</H><Text style={{ color: t.text }}>{tr('onb.mlDay', { n: defaultWater(kg) })}</Text>
              {plan.date ? <Sub style={{ marginTop: 8 }}>{tr('onb.eta', { date: plan.date.toLocaleDateString(loc(), { day: 'numeric', month: 'long', year: 'numeric' }) })}</Sub> : null}
            </Card>
          </>
        ) : null}
      </Screen>
    </SafeAreaView>
  );
}
