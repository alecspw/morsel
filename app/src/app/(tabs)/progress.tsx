import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { BarChart, LineChart } from '../../components/charts';
import { Button, Card, Chip, ChipRow, Divider, Empty, ErrorText, Field, H, IconBtn, Row, Screen, Spinner, Sub, Title } from '../../components/ui';
import { dailyTotals, day, weights } from '../../lib/api';
import { addDays, currentStreak, dateKey, lenOut, lenUnit, longestStreak, parseKey, weightIn, weightOut, weightUnit } from '../../lib/nutrition';
import { errMsg, pb, uid } from '../../lib/pb';
import { useSession } from '../../lib/session';
import { num, useLoad } from '../../lib/util';
import { macroColor, space, useTheme } from '../../theme';

type Range = 7 | 30 | 365 | 0;
const RANGES: [string, Range][] = [['Week', 7], ['Month', 30], ['Year', 365], ['All', 0]];

export default function Progress() {
  const t = useTheme();
  const router = useRouter();
  const { user } = useSession();
  const today = dateKey(new Date());
  const [range, setRange] = useState<Range>(30);
  const [days, setDays] = useState<7 | 30>(7);
  const [w, setW] = useState('');
  const [err, setErr] = useState('');

  const { data, loading, reload } = useLoad(async () => {
    const from = addDays(today, -365);
    const [ws, totals, meas, fasts, water] = await Promise.all([
      weights(), dailyTotals(from, today),
      pb.collection('body_measurements').getList<Record<string, number | string>>(1, 5, { filter: pb.filter('user = {:u}', { u: uid() }), sort: '-date,-created' }),
      pb.collection('fasts').getFullList<{ start: string; end?: string; target_hours: number }>({ filter: pb.filter('user = {:u} && end != ""', { u: uid() }), fields: 'start,end,target_hours' }),
      pb.collection('water_logs').getFullList<{ date: string; ml: number }>({ filter: pb.filter('user = {:u} && date >= {:a}', { u: uid(), a: from }), fields: 'date,ml' }),
    ]);
    return { ws, totals, meas: meas.items, fasts, water };
  });
  if (!user) return null;
  const u = user.units ?? 'metric';

  const logWeight = async () => {
    setErr('');
    try {
      const kg = weightIn(num(w), u);
      if (kg < 20 || kg > 500) throw new Error('Enter a realistic weight');
      await pb.collection('weights').create({ user: uid(), date: today, kg: +kg.toFixed(1) });
      setW(''); reload();
    } catch (e) { setErr(errMsg(e)); }
  };

  const ws = data?.ws ?? [];
  const cutoff = range ? addDays(today, -range) : '0000';
  const shown = ws.filter((x) => day(x) >= cutoff);
  const pts = shown.map((x) => ({ x: parseKey(day(x)).getTime(), y: weightOut(x.kg, u), label: parseKey(day(x)).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) }));
  const latest = ws.at(-1)?.kg ?? user.start_weight_kg;

  const bars = Array.from({ length: days }, (_, i) => {
    const k = addDays(today, i - days + 1);
    return { k, v: data?.totals.get(k) };
  });
  const logged = bars.filter((b) => b.v);
  const avg = (f: 'kcal' | 'protein' | 'carbs' | 'fat') => (logged.length ? logged.reduce((a, b) => a + b.v![f], 0) / logged.length : 0);

  const dates = Array.from(data?.totals.keys() ?? []);
  const streak = currentStreak(dates, today);
  const best = longestStreak(dates);

  // Achievements, all derived client-side from the loaded data.
  const dir = user.goal_type === 'gain' ? -1 : 1;
  const moved = (user.start_weight_kg - latest) * dir;
  const waterByDay = new Map<string, number>();
  data?.water.forEach((x) => waterByDay.set(day(x), (waterByDay.get(day(x)) ?? 0) + x.ml));
  const longestFast = Math.max(0, ...(data?.fasts ?? []).map((f) => (new Date(f.end!).getTime() - new Date(f.start).getTime()) / 3600_000));
  const reached = user.goal_type !== 'maintain' && (dir === 1 ? latest <= user.goal_weight_kg : latest >= user.goal_weight_kg);
  const badges: { icon: keyof typeof Ionicons.glyphMap; name: string; text: string; on: boolean }[] = [
    { icon: 'sparkles', name: 'First Crumb', text: 'Log your first meal', on: dates.length > 0 },
    { icon: 'flame', name: 'Week of Habit', text: '7 days in a row', on: best >= 7 },
    { icon: 'ribbon', name: 'Fortnight Flow', text: '14 days in a row', on: best >= 14 },
    { icon: 'trophy', name: 'Month of Mornings', text: '30 days in a row', on: best >= 30 },
    { icon: 'water', name: 'Well Watered', text: 'Hit your water goal', on: Array.from(waterByDay.values()).some((v) => v >= user.water_goal_ml) },
    { icon: 'timer', name: 'Clock Watcher', text: 'Finish a fast', on: longestFast > 0 },
    { icon: 'hourglass', name: 'Long Haul', text: 'Fast for 16 hours', on: longestFast >= 16 },
    { icon: 'trending-down', name: 'First Steps', text: 'Move 1 kg toward your goal', on: moved >= 1 },
    { icon: 'medal', name: 'Five Down', text: 'Move 5 kg toward your goal', on: moved >= 5 },
    { icon: 'flag', name: 'Summit', text: 'Reach your goal weight', on: reached },
  ];

  return (
    <Screen>
      <Title>Progress</Title>
      {loading && !data ? <Spinner /> : (
        <>
          <View style={{ flexDirection: 'row', gap: space.md }}>
            <Card style={{ flex: 1, alignItems: 'center' }}><Ionicons name="flame" size={26} color={t.coral} /><Text style={{ fontSize: 28, fontWeight: '800', color: t.text }}>{streak}</Text><Sub>day streak</Sub></Card>
            <Card style={{ flex: 1, alignItems: 'center' }}><Ionicons name="trophy" size={26} color={t.amber} /><Text style={{ fontSize: 28, fontWeight: '800', color: t.text }}>{best}</Text><Sub>best streak</Sub></Card>
          </View>

          <Card>
            <H right={<Sub>Goal {weightOut(user.goal_weight_kg, u)} {weightUnit(u)}</Sub>}>Weight</H>
            <Text style={{ fontSize: 32, fontWeight: '800', color: t.text }}>{weightOut(latest, u)} <Text style={{ fontSize: 16, color: t.sub }}>{weightUnit(u)}</Text></Text>
            <Sub>{moved >= 0 ? `${weightOut(Math.abs(moved), u)} ${weightUnit(u)} toward your goal` : `${weightOut(Math.abs(moved), u)} ${weightUnit(u)} away from your goal`} since {weightOut(user.start_weight_kg, u)}</Sub>
            <View style={{ marginVertical: space.md }}>
              {pts.length ? <LineChart points={pts} goal={user.goal_type === 'maintain' ? undefined : weightOut(user.goal_weight_kg, u)} /> : <Empty icon="analytics-outline" text="Log your weight to see the trend." />}
            </View>
            <ChipRow>{RANGES.map(([l, v]) => <Chip key={l} label={l} active={range === v} onPress={() => setRange(v)} />)}</ChipRow>
            <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-end', marginTop: space.md }}>
              <Field label="Log today's weight" suffix={weightUnit(u)} value={w} onChangeText={setW} keyboardType="decimal-pad" />
              <Button title="Save" onPress={logWeight} disabled={!w} />
            </View>
            <ErrorText>{err}</ErrorText>
          </Card>

          <Card>
            <H right={<ChipRow><Chip label="7d" active={days === 7} onPress={() => setDays(7)} /><Chip label="30d" active={days === 30} onPress={() => setDays(30)} /></ChipRow>}>Nutrition</H>
            <Text style={{ fontSize: 28, fontWeight: '800', color: t.text }}>{Math.round(avg('kcal'))} <Text style={{ fontSize: 15, color: t.sub }}>kcal / day average</Text></Text>
            <View style={{ marginVertical: space.md }}>
              <BarChart bars={bars.map((b) => ({ label: days === 7 ? parseKey(b.k).toLocaleDateString(undefined, { weekday: 'short' }).slice(0, 2) : String(parseKey(b.k).getDate()), value: b.v?.kcal ?? 0 }))} goal={user.calorie_goal} maxLabels={days === 7 ? 7 : 10} />
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={{ color: macroColor.protein, fontWeight: '700' }}>Protein {Math.round(avg('protein'))} g</Text>
              <Text style={{ color: macroColor.carbs, fontWeight: '700' }}>Carbs {Math.round(avg('carbs'))} g</Text>
              <Text style={{ color: macroColor.fat, fontWeight: '700' }}>Fat {Math.round(avg('fat'))} g</Text>
            </View>
            <Sub style={{ marginTop: 6 }}>Averages count only days with logged food ({logged.length} of {days}). Dashed line is your goal.</Sub>
          </Card>

          <Card>
            <H right={<IconBtn icon="add" color={t.primary} label="Add measurements" onPress={() => router.push('/measure')} />}>Body measurements</H>
            {data?.meas.length ? data.meas.map((m, i) => (
              <View key={i}>
                {i ? <Divider /> : null}
                <Row title={parseKey(String(m.date)).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}
                  sub={(['waist_cm', 'hip_cm', 'chest_cm', 'arm_cm', 'thigh_cm'] as const).filter((k) => m[k]).map((k) => `${k.split('_')[0]} ${lenOut(Number(m[k]), u)}${lenUnit(u)}`).join('  ·  ') + (m.body_fat_pct ? `  ·  fat ${m.body_fat_pct}%` : '')} />
              </View>
            )) : <Sub>Track waist, hips, chest, arms, thighs and body fat.</Sub>}
          </Card>

          <Card>
            <H>Achievements</H>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.md }}>
              {badges.map((b) => (
                <View key={b.name} style={{ width: '47%', flexGrow: 1, alignItems: 'center', gap: 4, padding: space.md, borderRadius: 16, backgroundColor: b.on ? t.amber + '26' : t.cardAlt, opacity: b.on ? 1 : 0.6 }}>
                  <Ionicons name={b.on ? b.icon : 'lock-closed'} size={26} color={b.on ? t.amber : t.sub} />
                  <Text style={{ color: t.text, fontWeight: '700', textAlign: 'center' }}>{b.name}</Text>
                  <Sub style={{ textAlign: 'center' }}>{b.text}</Sub>
                </View>
              ))}
            </View>
          </Card>
        </>
      )}
    </Screen>
  );
}
