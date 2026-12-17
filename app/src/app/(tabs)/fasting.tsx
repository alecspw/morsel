import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { Ring } from '../../components/charts';
import { Button, Card, Chip, ChipRow, Divider, Empty, ErrorText, Field, H, Row, Screen, Sub, Title } from '../../components/ui';
import { fmtDuration } from '../../lib/nutrition';
import { errMsg, pb, uid } from '../../lib/pb';
import { cancelFastReminder, scheduleFastReminder } from '../../lib/reminders';
import { useSession } from '../../lib/session';
import type { Fast } from '../../lib/types';
import { confirm, num, useLoad } from '../../lib/util';
import { space, useTheme } from '../../theme';

const PLANS = [['12:12', 12], ['14:10', 14], ['16:8', 16], ['18:6', 18], ['20:4', 20], ['23:1', 23]] as const;
const STAGES = [
  { from: 0, title: 'Fed state', text: 'Your body is working through the most recent meal.' },
  { from: 4, title: 'Settling', text: 'Digestion winds down and energy use steadies.' },
  { from: 8, title: 'Fuel switching', text: 'The body leans more on stored energy between meals.' },
  { from: 12, title: 'Extended window', text: 'Many people notice hunger comes in waves and passes.' },
  { from: 16, title: 'Deeper fast', text: 'A longer stretch without food; stay hydrated and listen to how you feel.' },
  { from: 24, title: 'Extended fast', text: 'Beyond a full day. Consider checking in with a professional before going further.' },
];

export default function Fasting() {
  const t = useTheme();
  const { user, refresh } = useSession();
  const { data, reload } = useLoad(() => pb.collection('fasts').getFullList<Fast>({ filter: pb.filter('user = {:u}', { u: uid() }), sort: '-start', batch: 200 }));
  const [now, setNow] = useState(Date.now());
  const [custom, setCustom] = useState('36');
  const [err, setErr] = useState('');
  useEffect(() => { const i = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(i); }, []);

  const active = data?.find((f) => !f.end) ?? null;
  const plan = user?.fasting_plan || '16:8';
  const target = plan === 'custom' ? Math.max(1, num(custom)) : (PLANS.find(([k]) => k === plan)?.[1] ?? 16);

  const choose = async (p: string) => { await pb.collection('users').update(uid(), { fasting_plan: p }); refresh(); };
  const start = async () => {
    setErr('');
    try {
      const f = await pb.collection('fasts').create<Fast>({ user: uid(), start: new Date().toISOString(), target_hours: target, plan });
      await scheduleFastReminder(new Date(new Date(f.start).getTime() + target * 3600_000));
      reload();
    } catch (e) { setErr(errMsg(e)); }
  };
  const stop = async () => { await pb.collection('fasts').update(active!.id, { end: new Date().toISOString() }); await cancelFastReminder(); reload(); };
  const shift = async (min: number) => {
    const s = new Date(new Date(active!.start).getTime() + min * 60_000);
    if (s.getTime() > Date.now()) return;
    await pb.collection('fasts').update(active!.id, { start: s.toISOString() });
    await scheduleFastReminder(new Date(s.getTime() + active!.target_hours * 3600_000));
    reload();
  };
  const del = (f: Fast) => confirm('Delete fast', 'Remove this entry from your history?', async () => { await pb.collection('fasts').delete(f.id); reload(); });

  const elapsedMs = active ? now - new Date(active.start).getTime() : 0;
  const targetMs = (active?.target_hours ?? target) * 3600_000;
  const hours = elapsedMs / 3600_000;
  const stage = [...STAGES].reverse().find((s) => hours >= s.from) ?? STAGES[0];
  const done = data?.filter((f) => f.end) ?? [];

  return (
    <Screen>
      <Title>Fasting</Title>
      <Card style={{ alignItems: 'center', gap: space.lg }}>
        <Ring size={250} stroke={20} progress={active ? elapsedMs / targetMs : 0} color={elapsedMs >= targetMs && active ? t.mint : t.primary}>
          {active ? (
            <>
              <Sub>{elapsedMs >= targetMs ? 'Goal reached' : 'Elapsed'}</Sub>
              <Text style={{ fontSize: 42, fontWeight: '800', color: t.text, fontVariant: ['tabular-nums'] }}>{fmtDuration(elapsedMs)}</Text>
              <Sub>{elapsedMs >= targetMs ? `+${fmtDuration(elapsedMs - targetMs)} over` : `${fmtDuration(targetMs - elapsedMs)} to go`}</Sub>
            </>
          ) : (
            <>
              <Text style={{ fontSize: 44, fontWeight: '800', color: t.text }}>{target}h</Text>
              <Sub>{plan === 'custom' ? 'Custom fast' : `${plan} plan`}</Sub>
            </>
          )}
        </Ring>
        {active ? (
          <>
            <Sub>Started {new Date(active.start).toLocaleString(undefined, { weekday: 'short', hour: '2-digit', minute: '2-digit' })}  ·  Target {active.target_hours} h</Sub>
            <ChipRow>
              <Chip label="Start -1 h" onPress={() => shift(-60)} /><Chip label="-15 min" onPress={() => shift(-15)} /><Chip label="+15 min" onPress={() => shift(15)} /><Chip label="+1 h" onPress={() => shift(60)} />
            </ChipRow>
            <Button kind="soft" title="End fast" icon="stop-circle-outline" onPress={stop} style={{ alignSelf: 'stretch' }} />
          </>
        ) : <Button title="Start fasting" icon="play" onPress={start} style={{ alignSelf: 'stretch' }} />}
        <ErrorText>{err}</ErrorText>
      </Card>

      {!active ? (
        <Card>
          <H>Plan</H>
          <ChipRow>
            {PLANS.map(([k]) => <Chip key={k} label={k === '23:1' ? 'OMAD 23:1' : k} active={plan === k} onPress={() => choose(k)} />)}
            <Chip label="5:2" active={plan === '5:2'} onPress={() => choose('5:2')} />
            <Chip label="Custom" active={plan === 'custom'} onPress={() => choose('custom')} />
          </ChipRow>
          {plan === 'custom' ? <View style={{ marginTop: space.md }}><Field label="Fasting hours" suffix="h" value={custom} onChangeText={setCustom} keyboardType="decimal-pad" /></View> : null}
          {plan === '5:2' ? <Sub style={{ marginTop: space.md }}>5:2 means eating normally on five days and keeping two non-consecutive days light (many people aim for roughly a quarter of usual calories). Use the diary to log those days; fasting windows here run 24 hours.</Sub> : null}
        </Card>
      ) : null}

      <Card>
        <H>What your body is doing</H>
        {STAGES.map((s, i) => {
          const on = active && hours >= s.from && (i === STAGES.length - 1 || hours < STAGES[i + 1].from);
          const past = active && hours >= (STAGES[i + 1]?.from ?? Infinity);
          return (
            <View key={s.from} style={{ flexDirection: 'row', gap: 12, opacity: active && !on && !past ? 0.5 : 1 }}>
              <View style={{ alignItems: 'center' }}>
                <View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: on ? t.primary : past ? t.mint : t.track, marginTop: 4 }} />
                {i < STAGES.length - 1 ? <View style={{ width: 2, flex: 1, backgroundColor: t.track, minHeight: 28 }} /> : null}
              </View>
              <View style={{ flex: 1, paddingBottom: 14 }}>
                <Text style={{ color: t.text, fontWeight: '700' }}>{s.from}h  {s.title}</Text>
                <Sub>{s.text}</Sub>
              </View>
            </View>
          );
        })}
        <Sub>General information only, not medical advice. Skip fasting if you are pregnant, underweight, have a history of disordered eating, or take medication that needs food.</Sub>
        {active ? <Text style={{ color: t.primary, fontWeight: '700', marginTop: 8 }}>Now: {stage.title}</Text> : null}
      </Card>

      <Card>
        <H>History</H>
        {done.length ? done.slice(0, 20).map((f, i) => {
          const h = (new Date(f.end!).getTime() - new Date(f.start).getTime()) / 3600_000;
          return (
            <View key={f.id}>
              {i ? <Divider /> : null}
              <Row icon={h >= f.target_hours ? 'checkmark-circle' : 'time'} color={h >= f.target_hours ? t.mint : t.amber}
                title={`${h.toFixed(1)} h of ${f.target_hours} h`} sub={new Date(f.start).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })}
                onPress={() => del(f)} />
            </View>
          );
        }) : <Empty icon="timer-outline" text="Completed fasts appear here." />}
      </Card>
    </Screen>
  );
}
