import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { loc, useT } from '../i18n';
import { weeklyInsights } from '../lib/api';
import { addDays } from '../lib/nutrition';
import type { Insights } from '../lib/types';
import { space, useTheme } from '../theme';
import { Card, H, IconBtn, Sub } from './ui';

const KEY = 'morsel.yesterday.dismissed';
const CACHE = 'morsel.yesterday.cache';

/** "Yesterday at a glance" for today's diary; dismissed once per day. */
export function YesterdayCard({ today }: { today: string }) {
  const t = useTheme();
  const tr = useT();
  const [d, setD] = useState<Insights | null>(null);
  const [hidden, setHidden] = useState(true);
  useEffect(() => {
    let dead = false;
    (async () => {
      if ((await AsyncStorage.getItem(KEY).catch(() => null)) === today) return;
      const y = addDays(today, -1);
      // one insights (possibly AI) call per day; reuse the cached result on later mounts
      const cached = await AsyncStorage.getItem(CACHE).catch(() => null);
      const hit = cached ? (JSON.parse(cached) as { day: string; r: Insights }) : null;
      const r = hit?.day === today ? hit.r : await weeklyInsights(y, y);
      if (hit?.day !== today) AsyncStorage.setItem(CACHE, JSON.stringify({ day: today, r })).catch(() => {});
      if (!dead && r.stats.days > 0) { setD(r); setHidden(false); }
    })().catch(() => {}); // optional card: stay hidden on any failure
    return () => { dead = true; };
  }, [today]);
  if (hidden || !d) return null;
  const s = d.stats;
  const cells: [string, string][] = [[tr('insights.kcal'), String(Math.round(s.avg_kcal))], [tr('insights.protein'), `${Math.round(s.avg_protein)} g`], [tr('insights.carbs'), `${Math.round(s.avg_carbs)} g`], [tr('insights.fat'), `${Math.round(s.avg_fat)} g`]];
  if (s.avg_steps) cells.push([tr('insights.steps'), Math.round(s.avg_steps).toLocaleString(loc())]);
  return (
    <Card style={{ gap: space.sm }}>
      <H right={<IconBtn icon="close" label={tr('yesterday.dismiss')} size={18} onPress={() => { setHidden(true); AsyncStorage.setItem(KEY, today).catch(() => {}); }} />}>{tr('yesterday.title')}</H>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.lg }}>
        {cells.map(([l, v]) => <View key={l}><Text style={{ color: t.text, fontWeight: '800', fontSize: 17 }}>{v}</Text><Sub>{l}</Sub></View>)}
      </View>
      {d.ai && d.summary ? <Text style={{ color: t.text, lineHeight: 21 }}>{d.summary}</Text> : null}
      {d.ai && d.tips?.length ? <Text style={{ color: t.sub, lineHeight: 20 }}>{'\u2022'} {d.tips[0]}</Text> : null}
    </Card>
  );
}
