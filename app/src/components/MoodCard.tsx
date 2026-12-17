import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { loc, useT } from '../i18n';
import { moodFor, saveMood } from '../lib/api';
import { moodCorrelation, parseKey } from '../lib/nutrition';
import { errMsg } from '../lib/pb';
import type { MoodLog } from '../lib/types';
import { notify, useLoad } from '../lib/util';
import { space, useTheme } from '../theme';
import { LineChart } from './charts';
import { Card, Chip, Empty, Field, H, Sub, Button } from './ui';

export const MOOD_COLORS = ['#E5604D', '#F0954A', '#F2C14E', '#9CC95B', '#4CB782'];
export const MOOD_TAGS = ['slept_well', 'stressed', 'active', 'bloated', 'focused', 'tired', 'social', 'travelling'] as const;

/** Simple original face: the mouth curve bends from a frown (1) to a smile (5). */
export function Face({ v, size = 44, color }: { v: number; size?: number; color: string }) {
  const bend = 0.5 + (v - 1) * 0.1;
  const s = size;
  return (
    <Svg width={s} height={s} viewBox="0 0 1 1">
      <Circle cx={0.5} cy={0.5} r={0.46} fill={color + '33'} stroke={color} strokeWidth={0.05} />
      <Circle cx={0.35} cy={0.4} r={0.045} fill={color} />
      <Circle cx={0.65} cy={0.4} r={0.045} fill={color} />
      <Path d={`M0.3,0.68 Q0.5,${bend + 0.2} 0.7,0.68`} stroke={color} strokeWidth={0.05} strokeLinecap="round" fill="none" />
    </Svg>
  );
}

function Scale({ value, onChange, label }: { value: number; onChange: (n: number) => void; label: string }) {
  const t = useTheme();
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ color: t.sub, fontSize: 13, fontWeight: '600' }}>{label}</Text>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {[1, 2, 3, 4, 5].map((n) => (
          <Pressable key={n} accessibilityLabel={`${label} ${n}`} onPress={() => onChange(value === n ? 0 : n)}
            style={{ flex: 1, paddingVertical: 9, borderRadius: 12, alignItems: 'center', backgroundColor: value === n ? t.primary : t.cardAlt }}>
            <Text style={{ color: value === n ? '#fff' : t.text, fontWeight: '700' }}>{n}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

export function MoodCard({ date }: { date: string }) {
  const t = useTheme();
  const tr = useT();
  const { data, loading, setData } = useLoad(() => moodFor(date).catch(() => undefined), [date]); // undefined = server without the collection
  const [mood, setMood] = useState(0);
  const [energy, setEnergy] = useState(0);
  const [hunger, setHunger] = useState(0);
  const [tags, setTags] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    setMood(data?.mood ?? 0); setEnergy(data?.energy ?? 0); setHunger(data?.hunger ?? 0); setTags(data?.tags ?? []); setNote(data?.note ?? ''); setSaved(false);
  }, [data, date]);
  if (data === undefined && !loading) return null;

  const save = async () => {
    setBusy(true);
    try {
      const r = await saveMood(date, { mood: mood || 3, energy: energy || 3, hunger: hunger || 3, tags, note: note.trim() }, data?.id);
      setData(r as MoodLog); setSaved(true);
    } catch (e) { notify(errMsg(e)); } finally { setBusy(false); }
  };
  const toggle = (k: string) => setTags((a) => (a.includes(k) ? a.filter((x) => x !== k) : [...a, k]));
  return (
    <Card style={{ gap: space.md }}>
      <H>{tr('mood.title')}</H>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        {[1, 2, 3, 4, 5].map((n) => (
          <Pressable key={n} accessibilityLabel={tr(`mood.m${n}` as never)} onPress={() => setMood(mood === n ? 0 : n)} style={{ alignItems: 'center', gap: 2, opacity: !mood || mood === n ? 1 : 0.4 }}>
            <Face v={n} size={mood === n ? 52 : 46} color={MOOD_COLORS[n - 1]} />
            <Text style={{ color: t.sub, fontSize: 11 }}>{tr(`mood.m${n}` as never)}</Text>
          </Pressable>
        ))}
      </View>
      <Scale value={energy} onChange={setEnergy} label={tr('mood.energy')} />
      <Scale value={hunger} onChange={setHunger} label={tr('mood.hunger')} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
        {MOOD_TAGS.map((k) => <Chip key={k} label={tr(`mood.tag.${k}` as never)} active={tags.includes(k)} onPress={() => toggle(k)} />)}
      </View>
      <Field value={note} onChangeText={setNote} placeholder={tr('mood.note')} autoCapitalize="sentences" multiline />
      <Button kind={saved ? 'soft' : 'primary'} icon={saved ? 'checkmark' : undefined} title={saved ? tr('mood.saved') : tr('common.save')} onPress={save} loading={busy} disabled={!mood && !energy && !hunger && !tags.length && !note.trim()} />
    </Card>
  );
}

/** 30-day mood line plus a neutral note comparing intake on good and low mood days. */
export function MoodTrend({ logs, kcalByDay }: { logs: MoodLog[]; kcalByDay: Map<string, { kcal: number }> }) {
  const tr = useT();
  const t = useTheme();
  const pts = logs.map((l) => ({ x: parseKey(l.date).getTime(), y: l.mood, label: parseKey(l.date).toLocaleDateString(loc(), { day: 'numeric', month: 'short' }) }));
  const c = moodCorrelation(logs.map((l) => ({ mood: l.mood, kcal: kcalByDay.get(l.date.slice(0, 10))?.kcal ?? 0 })));
  return (
    <Card style={{ gap: space.md }}>
      <H>{tr('mood.trend')}</H>
      {pts.length > 1 ? <LineChart points={pts} color={t.primary} fmt={(n) => String(Math.round(n))} /> : <Empty icon="happy-outline" text={tr('mood.trendEmpty')} />}
      {c ? <Sub>{tr('mood.corr', { good: c.good, low: c.low, ng: c.nGood, nl: c.nLow })}</Sub> : pts.length > 1 ? <Sub>{tr('mood.corrNeed')}</Sub> : null}
    </Card>
  );
}
