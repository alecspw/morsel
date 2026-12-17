import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { BarChart, LineChart } from '../../components/charts';
import { MoodTrend } from '../../components/MoodCard';
import { loc, useT } from '../../i18n';
import { activityRange } from '../../lib/activity';
import { moodRange, weeklyInsights } from '../../lib/api';
import type { Insights } from '../../lib/types';
import { Button, Card, Chip, ChipRow, Divider, Empty, ErrorText, Field, H, IconBtn, Row, Screen, Spinner, Sub, Title } from '../../components/ui';
import { healthEnabled, isAvailable, readLatestWeight, writeWeight } from '../../lib/health';
import { addWeight, dailyTotals, day, weights } from '../../lib/api';
import { useOffline } from '../../lib/offline';
import { DEFAULT_STEP_GOAL, addDays, currentStreak, dateKey, lenOut, lenUnit, longestStreak, parseKey, weightIn, weightOut, weightUnit } from '../../lib/nutrition';
import { errMsg, pb, uid } from '../../lib/pb';
import { useSession } from '../../lib/session';
import { num, useLoad } from '../../lib/util';
import { macroColor, space, useTheme } from '../../theme';

type Range = 7 | 30 | 365 | 0;
const RANGES: [string, Range][] = [['week', 7], ['month', 30], ['year', 365], ['all', 0]];

export default function Progress() {
  const t = useTheme();
  const tr = useT();
  const router = useRouter();
  const { user } = useSession();
  const today = dateKey(new Date());
  const [range, setRange] = useState<Range>(30);
  const [days, setDays] = useState<7 | 30>(7);
  const [stepDays, setStepDays] = useState<7 | 30>(7);
  const [w, setW] = useState('');
  const [err, setErr] = useState('');

  const { tick } = useOffline();
  const { data, loading, reload } = useLoad(async () => {
    const from = addDays(today, -365);
    let wsAll = await weights();
    if (await healthEnabled() && await isAvailable()) { // pull a newer weight from the phone's health store
      const hw = await readLatestWeight();
      const last = wsAll.at(-1);
      if (hw && hw.at.getTime() > Date.now() - 365 * 864e5 && (!last || dateKey(hw.at) > day(last))) {
        await addWeight(dateKey(hw.at), +hw.kg.toFixed(1)).catch(() => {});
        wsAll = await weights();
      }
    }
    const [ws, totals, meas, fasts, water, act, mood] = await Promise.all([
      Promise.resolve(wsAll), dailyTotals(from, today),
      pb.collection('body_measurements').getList<Record<string, number | string>>(1, 5, { filter: pb.filter('user = {:u}', { u: uid() }), sort: '-date,-created' }),
      pb.collection('fasts').getFullList<{ start: string; end?: string; target_hours: number }>({ filter: pb.filter('user = {:u} && end != ""', { u: uid() }), fields: 'start,end,target_hours' }),
      pb.collection('water_logs').getFullList<{ date: string; ml: number }>({ filter: pb.filter('user = {:u} && date >= {:a}', { u: uid(), a: from }), fields: 'date,ml' }),
      activityRange(addDays(today, -30), today),
      moodRange(addDays(today, -29), today).catch(() => []), // server without the mood journal
    ]);
    return { ws, totals, meas: meas.items, fasts, water, act, mood };
  }, [tick]);
  if (!user) return null;
  const u = user.units ?? 'metric';

  const logWeight = async () => {
    setErr('');
    try {
      const kg = weightIn(num(w), u);
      if (kg < 20 || kg > 500) throw new Error(tr('progress.badWeight'));
      await addWeight(today, +kg.toFixed(1));
      if (await healthEnabled()) writeWeight(+kg.toFixed(1));
      setW(''); reload();
    } catch (e) { setErr(errMsg(e)); }
  };

  const ws = data?.ws ?? [];
  const cutoff = range ? addDays(today, -range) : '0000';
  const shown = ws.filter((x) => day(x) >= cutoff);
  const pts = shown.map((x) => ({ x: parseKey(day(x)).getTime(), y: weightOut(x.kg, u), label: parseKey(day(x)).toLocaleDateString(loc(), { day: 'numeric', month: 'short' }) }));
  const latest = ws.at(-1)?.kg ?? user.start_weight_kg;

  const bars = Array.from({ length: days }, (_, i) => {
    const k = addDays(today, i - days + 1);
    return { k, v: data?.totals.get(k) };
  });
  const logged = bars.filter((b) => b.v);
  const avg = (f: 'kcal' | 'protein' | 'carbs' | 'fat') => (logged.length ? logged.reduce((a, b) => a + b.v![f], 0) / logged.length : 0);

  const stepMap = new Map((data?.act ?? []).map((a) => [day(a), a.steps]));
  const stepBars = Array.from({ length: stepDays }, (_, i) => {
    const k = addDays(today, i - stepDays + 1);
    return { label: stepDays === 7 ? parseKey(k).toLocaleDateString(loc(), { weekday: 'short' }).slice(0, 2) : String(parseKey(k).getDate()), value: stepMap.get(k) ?? 0 };
  });
  const stepDaysLogged = stepBars.filter((b) => b.value > 0).length;
  const stepAvg = stepDaysLogged ? stepBars.reduce((a, b) => a + b.value, 0) / stepDaysLogged : 0;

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
    { icon: 'sparkles', name: tr('badge.first'), text: tr('badge.firstText'), on: dates.length > 0 },
    { icon: 'flame', name: tr('badge.week'), text: tr('badge.weekText'), on: best >= 7 },
    { icon: 'ribbon', name: tr('badge.fortnight'), text: tr('badge.fortnightText'), on: best >= 14 },
    { icon: 'trophy', name: tr('badge.month'), text: tr('badge.monthText'), on: best >= 30 },
    { icon: 'water', name: tr('badge.water'), text: tr('badge.waterText'), on: Array.from(waterByDay.values()).some((v) => v >= user.water_goal_ml) },
    { icon: 'timer', name: tr('badge.clock'), text: tr('badge.clockText'), on: longestFast > 0 },
    { icon: 'hourglass', name: tr('badge.haul'), text: tr('badge.haulText'), on: longestFast >= 16 },
    { icon: 'trending-down', name: tr('badge.steps'), text: tr('badge.stepsText'), on: moved >= 1 },
    { icon: 'medal', name: tr('badge.five'), text: tr('badge.fiveText'), on: moved >= 5 },
    { icon: 'flag', name: tr('badge.summit'), text: tr('badge.summitText'), on: reached },
  ];

  return (
    <Screen>
      <Title>{tr('tab.progress')}</Title>
      {loading && !data ? <Spinner /> : (
        <>
          <View style={{ flexDirection: 'row', gap: space.md }}>
            <Card style={{ flex: 1, alignItems: 'center' }}><Ionicons name="flame" size={26} color={t.coral} /><Text style={{ fontSize: 28, fontWeight: '800', color: t.text }}>{streak}</Text><Sub>{tr('progress.streak')}</Sub></Card>
            <Card style={{ flex: 1, alignItems: 'center' }}><Ionicons name="trophy" size={26} color={t.amber} /><Text style={{ fontSize: 28, fontWeight: '800', color: t.text }}>{best}</Text><Sub>{tr('progress.best')}</Sub></Card>
          </View>

          <Card>
            <H right={<Sub>{tr('progress.goalW', { w: weightOut(user.goal_weight_kg, u), unit: weightUnit(u) })}</Sub>}>{tr('progress.weight')}</H>
            <Text style={{ fontSize: 32, fontWeight: '800', color: t.text }}>{weightOut(latest, u)} <Text style={{ fontSize: 16, color: t.sub }}>{weightUnit(u)}</Text></Text>
            <Sub>{tr('progress.since', { text: tr(moved >= 0 ? 'progress.toward' : 'progress.away', { w: weightOut(Math.abs(moved), u), unit: weightUnit(u) }), w: weightOut(user.start_weight_kg, u) })}</Sub>
            <View style={{ marginVertical: space.md }}>
              {pts.length ? <LineChart points={pts} goal={user.goal_type === 'maintain' ? undefined : weightOut(user.goal_weight_kg, u)} /> : <Empty icon="analytics-outline" text={tr('progress.weightEmpty')} />}
            </View>
            <ChipRow>{RANGES.map(([l, v]) => <Chip key={l} label={tr(`progress.${l}` as never)} active={range === v} onPress={() => setRange(v)} />)}</ChipRow>
            <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-end', marginTop: space.md }}>
              <Field label={tr('progress.logWeight')} suffix={weightUnit(u)} value={w} onChangeText={setW} keyboardType="decimal-pad" />
              <Button title={tr('common.save')} onPress={logWeight} disabled={!w} />
            </View>
            <ErrorText>{err}</ErrorText>
          </Card>

          <Card>
            <H right={<ChipRow><Chip label="7d" active={days === 7} onPress={() => setDays(7)} /><Chip label="30d" active={days === 30} onPress={() => setDays(30)} /></ChipRow>}>{tr('progress.nutrition')}</H>
            <Text style={{ fontSize: 28, fontWeight: '800', color: t.text }}>{Math.round(avg('kcal'))} <Text style={{ fontSize: 15, color: t.sub }}>{tr('progress.avgKcal')}</Text></Text>
            <View style={{ marginVertical: space.md }}>
              <BarChart bars={bars.map((b) => ({ label: days === 7 ? parseKey(b.k).toLocaleDateString(loc(), { weekday: 'short' }).slice(0, 2) : String(parseKey(b.k).getDate()), value: b.v?.kcal ?? 0 }))} goal={user.calorie_goal} maxLabels={days === 7 ? 7 : 10} />
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={{ color: macroColor.protein, fontWeight: '700' }}>{tr('progress.proteinAvg', { n: Math.round(avg('protein')) })}</Text>
              <Text style={{ color: macroColor.carbs, fontWeight: '700' }}>{tr('progress.carbsAvg', { n: Math.round(avg('carbs')) })}</Text>
              <Text style={{ color: macroColor.fat, fontWeight: '700' }}>{tr('progress.fatAvg', { n: Math.round(avg('fat')) })}</Text>
            </View>
            <Sub style={{ marginTop: 6 }}>{tr('progress.avgNote', { n: logged.length, days })}</Sub>
          </Card>

          <Card>
            <H right={<ChipRow><Chip label="7d" active={stepDays === 7} onPress={() => setStepDays(7)} /><Chip label="30d" active={stepDays === 30} onPress={() => setStepDays(30)} /></ChipRow>}>{tr('progress.steps')}</H>
            <Text style={{ fontSize: 28, fontWeight: '800', color: t.text }}>{Math.round(stepAvg).toLocaleString(loc())} <Text style={{ fontSize: 15, color: t.sub }}>{tr('progress.stepsAvg')}</Text></Text>
            <View style={{ marginVertical: space.md }}>
              <BarChart color={t.blue} bars={stepBars} goal={user.step_goal || DEFAULT_STEP_GOAL} maxLabels={stepDays === 7 ? 7 : 10} />
            </View>
            <Sub>{tr('progress.stepsNote')}</Sub>
          </Card>

          <MoodTrend logs={data?.mood ?? []} kcalByDay={data?.totals ?? new Map()} />

          <InsightsCard />

          <Card onPress={() => router.push('/body-values')}>
            <Row icon="pulse-outline" title={tr('body.title')} sub={tr('body.subtitle')} onPress={() => router.push('/body-values')} />
          </Card>

          <Card>
            <H right={<IconBtn icon="add" color={t.primary} label={tr('progress.addMeasure')} onPress={() => router.push('/measure')} />}>{tr('progress.measurements')}</H>
            {data?.meas.length ? data.meas.map((m, i) => (
              <View key={i}>
                {i ? <Divider /> : null}
                <Row title={parseKey(String(m.date)).toLocaleDateString(loc(), { day: 'numeric', month: 'short', year: 'numeric' })}
                  sub={(['waist_cm', 'hip_cm', 'chest_cm', 'arm_cm', 'thigh_cm'] as const).filter((k) => m[k]).map((k) => `${tr(`progress.${k.split('_')[0]}` as never)} ${lenOut(Number(m[k]), u)}${lenUnit(u)}`).join('  ·  ') + (m.body_fat_pct ? `  ·  ${tr('progress.fatPct', { n: String(m.body_fat_pct) })}` : '')} />
              </View>
            )) : <Sub>{tr('progress.measureEmpty')}</Sub>}
          </Card>

          <Card>
            <H>{tr('progress.achievements')}</H>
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

function InsightsCard() {
  const t = useTheme();
  const tr = useT();
  const [d, setD] = useState<Insights | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(true);
  const load = async () => {
    const to = dateKey(new Date());
    setBusy(true); setErr('');
    try { setD(await weeklyInsights(addDays(to, -6), to)); } catch (e) { setErr(errMsg(e)); } finally { setBusy(false); }
  };
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const st = d?.stats;
  const cells: [string, string][] = st ? [
    [tr('insights.days'), `${st.days} / 7`], [tr('insights.kcal'), String(Math.round(st.avg_kcal))], [tr('insights.protein'), `${Math.round(st.avg_protein)} g`],
    [tr('insights.carbs'), `${Math.round(st.avg_carbs)} g`], [tr('insights.fat'), `${Math.round(st.avg_fat)} g`], [tr('insights.steps'), Math.round(st.avg_steps).toLocaleString(loc())],
    [tr('insights.weight'), st.weight_change_kg == null ? '-' : `${st.weight_change_kg > 0 ? '+' : ''}${Math.round(st.weight_change_kg * 10) / 10} kg`], [tr('insights.fasts'), String(st.fasts_completed)],
  ] : [];
  return (
    <Card style={{ gap: space.md }}>
      <H right={<IconBtn icon="refresh" label={tr('common.refresh')} onPress={load} />}>{tr('insights.title')}</H>
      {busy && !d ? <Spinner /> : null}
      {err && !d ? <><ErrorText>{tr('insights.error', { msg: err })}</ErrorText><Button kind="soft" title={tr('common.retry')} onPress={load} /></> : null}
      {st ? (
        <>
          <Sub>{tr('insights.last7')}</Sub>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {cells.map(([l, v]) => (
              <View key={l} style={{ width: '48%', flexGrow: 1, backgroundColor: t.cardAlt, borderRadius: 14, padding: space.md }}>
                <Text style={{ color: t.text, fontSize: 18, fontWeight: '800' }}>{v}</Text>
                <Sub>{l}</Sub>
              </View>
            ))}
          </View>
          {d!.ai && d!.summary ? <Text style={{ color: t.text, fontSize: 15, lineHeight: 22 }}>{d!.summary}</Text> : null}
          {d!.ai && d!.tips?.length ? (
            <View style={{ gap: 6 }}>
              <Text style={{ color: t.text, fontWeight: '700' }}>{tr('insights.tips')}</Text>
              {d!.tips.map((x, i) => <Text key={i} style={{ color: t.text, lineHeight: 21 }}>{'\u2022'} {x}</Text>)}
            </View>
          ) : null}
          {!d!.ai ? <Sub>{tr('insights.aiOff')}</Sub> : null}
          {err ? <ErrorText>{tr('insights.error', { msg: err })}</ErrorText> : null}
        </>
      ) : null}
    </Card>
  );
}
