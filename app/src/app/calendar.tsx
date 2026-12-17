import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { MOOD_COLORS } from '../components/MoodCard';
import { Card, H, Screen, Spinner, Sub } from '../components/ui';
import { loc, useT } from '../i18n';
import { dailyTotals, moodRange } from '../lib/api';
import { addDays, addMonths, dateKey, goalMet, monthCells, parseKey } from '../lib/nutrition';
import { pb, uid } from '../lib/pb';
import { useSession } from '../lib/session';
import { useLoad } from '../lib/util';
import { space, useTheme } from '../theme';

export default function CalendarScreen() {
  const t = useTheme();
  const tr = useT();
  const router = useRouter();
  const { user } = useSession();
  const today = dateKey(new Date());
  const [month, setMonth] = useState(addMonths(today, 0));
  const { cells, first, last } = monthCells(month);
  const goal = user?.calorie_goal || 2000;

  const { data, loading } = useLoad(async () => {
    const f = (p: Promise<unknown[]>) => p.catch(() => [] as never[]); // optional data: a missing collection only hides its dots
    const [totals, fasts, moods] = await Promise.all([
      dailyTotals(first, last),
      f(pb.collection('fasts').getFullList<{ start: string; end?: string; target_hours: number }>({ filter: pb.filter('user = {:u} && end != "" && start >= {:a} && start < {:b}', { u: uid(), a: addDays(first, -1), b: addDays(last, 2) }), fields: 'start,end,target_hours' })),
      f(moodRange(first, last)),
    ]);
    const fastDays = new Set<string>();
    for (const x of fasts as { start: string; end?: string; target_hours: number }[]) {
      if (new Date(x.end!).getTime() - new Date(x.start).getTime() >= x.target_hours * 3600_000) fastDays.add(dateKey(new Date(x.end!))); // counted on the day it ended
    }
    return { totals, fastDays, mood: new Map((moods as { date: string; mood: number }[]).map((m) => [m.date.slice(0, 10), m.mood])) };
  }, [month]);

  const all = cells.filter((c): c is string => !!c);
  const logged = all.filter((k) => data?.totals.has(k)).length;
  const goalDays = all.filter((k) => goalMet(data?.totals.get(k)?.kcal ?? 0, goal)).length;
  const fasts = all.filter((k) => data?.fastDays.has(k)).length;
  const wk = Array.from({ length: 7 }, (_, i) => parseKey(addDays('2024-01-01', i)).toLocaleDateString(loc(), { weekday: 'narrow' })); // 2024-01-01 is a Monday

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Pressable hitSlop={10} accessibilityLabel={tr('calendar.prev')} onPress={() => setMonth(addMonths(month, -1))}><Ionicons name="chevron-back" size={24} color={t.text} /></Pressable>
        <Pressable onPress={() => setMonth(addMonths(today, 0))}><Text style={{ color: t.text, fontSize: 20, fontWeight: '800' }}>{parseKey(month).toLocaleDateString(loc(), { month: 'long', year: 'numeric' })}</Text></Pressable>
        <Pressable hitSlop={10} accessibilityLabel={tr('calendar.next')} onPress={() => setMonth(addMonths(month, 1))}><Ionicons name="chevron-forward" size={24} color={t.text} /></Pressable>
      </View>
      <Card style={{ gap: 6 }}>
        <View style={{ flexDirection: 'row' }}>{wk.map((w, i) => <Text key={i} style={{ flex: 1, textAlign: 'center', color: t.sub, fontSize: 12, fontWeight: '600' }}>{w}</Text>)}</View>
        {loading && !data ? <Spinner /> : Array.from({ length: Math.ceil(cells.length / 7) }, (_, r) => (
          <View key={r} style={{ flexDirection: 'row' }}>
            {Array.from({ length: 7 }, (_, c) => {
              const k = cells[r * 7 + c] ?? null;
              if (!k) return <View key={c} style={{ flex: 1 }} />;
              const m = data?.mood.get(k);
              const kc = data?.totals.get(k)?.kcal ?? 0;
              return (
                <Pressable key={c} accessibilityLabel={k} onPress={() => router.navigate({ pathname: '/', params: { date: k, n: String(Date.now()) } })}
                  style={{ flex: 1, alignItems: 'center', paddingVertical: 6, margin: 1, borderRadius: 12, backgroundColor: m ? MOOD_COLORS[m - 1] + '33' : 'transparent', borderWidth: k === today ? 2 : 0, borderColor: t.primary }}>
                  <Text style={{ color: t.text, fontWeight: '600', fontSize: 15 }}>{parseKey(k).getDate()}</Text>
                  <View style={{ flexDirection: 'row', gap: 3, height: 7, marginTop: 3 }}>
                    {data?.totals.has(k) ? <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: t.primary }} /> : null}
                    {goalMet(kc, goal) ? <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: t.mint }} /> : null}
                    {data?.fastDays.has(k) ? <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: t.violet }} /> : null}
                  </View>
                </Pressable>
              );
            })}
          </View>
        ))}
      </Card>
      <Card style={{ gap: space.sm }}>
        <H>{tr('calendar.summary')}</H>
        <View style={{ flexDirection: 'row', justifyContent: 'space-around' }}>
          {([[logged, tr('calendar.logged')], [goalDays, tr('calendar.goalDays')], [fasts, tr('calendar.fasts')]] as const).map(([n, l]) => (
            <View key={l} style={{ alignItems: 'center' }}><Text style={{ color: t.text, fontSize: 24, fontWeight: '800' }}>{n}</Text><Sub>{l}</Sub></View>
          ))}
        </View>
      </Card>
      <Card style={{ gap: 6 }}>
        <Legend color={t.primary} text={tr('calendar.legendLogged')} />
        <Legend color={t.mint} text={tr('calendar.legendGoal')} />
        <Legend color={t.violet} text={tr('calendar.legendFast')} />
        <Legend color={MOOD_COLORS[3]} text={tr('calendar.legendMood')} square />
      </Card>
    </Screen>
  );
}

function Legend({ color, text, square }: { color: string; text: string; square?: boolean }) {
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><View style={{ width: 10, height: 10, borderRadius: square ? 3 : 5, backgroundColor: color + (square ? '66' : '') }} /><Sub>{text}</Sub></View>;
}
