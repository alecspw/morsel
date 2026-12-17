import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { Ring } from '../../components/charts';
import { loc, useT } from '../../i18n';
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
  { from: 0, id: 'fed' }, { from: 4, id: 'settling' }, { from: 8, id: 'switch' }, { from: 12, id: 'extended' }, { from: 16, id: 'deeper' }, { from: 24, id: 'long' },
] as const;

export default function Fasting() {
  const t = useTheme();
  const tr = useT();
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
  const del = (f: Fast) => confirm(tr('fasting.deleteTitle'), tr('fasting.deleteMsg'), async () => { await pb.collection('fasts').delete(f.id); reload(); });

  const elapsedMs = active ? now - new Date(active.start).getTime() : 0;
  const targetMs = (active?.target_hours ?? target) * 3600_000;
  const hours = elapsedMs / 3600_000;
  const stage = [...STAGES].reverse().find((s) => hours >= s.from) ?? STAGES[0];
  const done = data?.filter((f) => f.end) ?? [];

  return (
    <Screen>
      <Title>{tr('tab.fasting')}</Title>
      <Card style={{ alignItems: 'center', gap: space.lg }}>
        <Ring size={250} stroke={20} progress={active ? elapsedMs / targetMs : 0} color={elapsedMs >= targetMs && active ? t.mint : t.primary}>
          {active ? (
            <>
              <Sub>{elapsedMs >= targetMs ? tr('fasting.goalReached') : tr('fasting.elapsed')}</Sub>
              <Text style={{ fontSize: 42, fontWeight: '800', color: t.text, fontVariant: ['tabular-nums'] }}>{fmtDuration(elapsedMs)}</Text>
              <Sub>{elapsedMs >= targetMs ? tr('fasting.over', { t: fmtDuration(elapsedMs - targetMs) }) : tr('fasting.toGo', { t: fmtDuration(targetMs - elapsedMs) })}</Sub>
            </>
          ) : (
            <>
              <Text style={{ fontSize: 44, fontWeight: '800', color: t.text }}>{target}h</Text>
              <Sub>{plan === 'custom' ? tr('fasting.customFast') : tr('fasting.planName', { plan })}</Sub>
            </>
          )}
        </Ring>
        {active ? (
          <>
            <Sub>{tr('fasting.started', { when: new Date(active.start).toLocaleString(loc(), { weekday: 'short', hour: '2-digit', minute: '2-digit' }), h: active.target_hours })}</Sub>
            <ChipRow>
              <Chip label={tr('fasting.startMinus1h')} onPress={() => shift(-60)} /><Chip label={tr('fasting.minus15')} onPress={() => shift(-15)} /><Chip label={tr('fasting.plus15')} onPress={() => shift(15)} /><Chip label={tr('fasting.plus1h')} onPress={() => shift(60)} />
            </ChipRow>
            <Button kind="soft" title={tr('fasting.end')} icon="stop-circle-outline" onPress={stop} style={{ alignSelf: 'stretch' }} />
          </>
        ) : <Button title={tr('fasting.start')} icon="play" onPress={start} style={{ alignSelf: 'stretch' }} />}
        <ErrorText>{err}</ErrorText>
      </Card>

      {!active ? (
        <Card>
          <H>{tr('fasting.plan')}</H>
          <ChipRow>
            {PLANS.map(([k]) => <Chip key={k} label={k === '23:1' ? tr('fasting.omad') : k} active={plan === k} onPress={() => choose(k)} />)}
            <Chip label="5:2" active={plan === '5:2'} onPress={() => choose('5:2')} />
            <Chip label={tr('fasting.custom')} active={plan === 'custom'} onPress={() => choose('custom')} />
          </ChipRow>
          {plan === 'custom' ? <View style={{ marginTop: space.md }}><Field label={tr('fasting.hours')} suffix="h" value={custom} onChangeText={setCustom} keyboardType="decimal-pad" /></View> : null}
          {plan === '5:2' ? <Sub style={{ marginTop: space.md }}>{tr('fasting.fiveTwo')}</Sub> : null}
        </Card>
      ) : null}

      <Card>
        <H>{tr('fasting.body')}</H>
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
                <Text style={{ color: t.text, fontWeight: '700' }}>{tr('fasting.stage', { h: s.from, title: tr(`fasting.${s.id}Title` as never) })}</Text>
                <Sub>{tr(`fasting.${s.id}Text` as never)}</Sub>
              </View>
            </View>
          );
        })}
        <Sub>{tr('fasting.disclaimer')}</Sub>
        {active ? <Text style={{ color: t.primary, fontWeight: '700', marginTop: 8 }}>{tr('fasting.now', { stage: tr(`fasting.${stage.id}Title` as never) })}</Text> : null}
      </Card>

      <Card>
        <H>{tr('fasting.history')}</H>
        {done.length ? done.slice(0, 20).map((f, i) => {
          const h = (new Date(f.end!).getTime() - new Date(f.start).getTime()) / 3600_000;
          return (
            <View key={f.id}>
              {i ? <Divider /> : null}
              <Row icon={h >= f.target_hours ? 'checkmark-circle' : 'time'} color={h >= f.target_hours ? t.mint : t.amber}
                title={tr('fasting.hOfH', { h: h.toFixed(1), target: f.target_hours })} sub={new Date(f.start).toLocaleDateString(loc(), { weekday: 'short', day: 'numeric', month: 'short' })}
                onPress={() => del(f)} />
            </View>
          );
        }) : <Empty icon="timer-outline" text={tr('fasting.historyEmpty')} />}
      </Card>
    </Screen>
  );
}
