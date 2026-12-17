import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { LineChart } from '../components/charts';
import { Button, Card, Chip, ChipRow, Divider, Empty, ErrorText, Field, H, Row, Screen, Spinner, Sub } from '../components/ui';
import { loc, useT } from '../i18n';
import { addBodyValue, bodyValues, deleteBodyValue } from '../lib/api';
import { GlucoseUnit, glucoseConvert, parseKey, r1 } from '../lib/nutrition';
import { errMsg } from '../lib/pb';
import type { BodyKind, BodyValue } from '../lib/types';
import { confirm, num, todayKey, useLoad } from '../lib/util';
import { macroColor, space, useTheme } from '../theme';

const KINDS: BodyKind[] = ['blood_pressure', 'blood_glucose', 'resting_hr'];
const short = (d: string) => parseKey(d).toLocaleDateString(loc(), { day: 'numeric', month: 'short' });

export default function BodyValues() {
  const t = useTheme();
  const tr = useT();
  const [kind, setKind] = useState<BodyKind>('blood_pressure');
  const { data, loading, error, reload } = useLoad(() => bodyValues(kind), [kind]);
  const [sys, setSys] = useState('');
  const [dia, setDia] = useState('');
  const [val, setVal] = useState('');
  const [unit, setUnit] = useState<GlucoseUnit>('mg/dL');
  const [note, setNote] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setErr('');
    try {
      const base = { date: todayKey(), kind, note: note.trim() || undefined };
      if (kind === 'blood_pressure') {
        const s = Math.round(num(sys)), d = Math.round(num(dia));
        if (s < 50 || s > 300 || d < 30 || d > 200 || d >= s) throw new Error(tr('body.badBp'));
        setBusy(true); await addBodyValue({ ...base, systolic: s, diastolic: d, unit: 'mmHg' });
      } else if (kind === 'blood_glucose') {
        const v = num(val);
        if (unit === 'mg/dL' ? v < 20 || v > 800 : v < 1 || v > 45) throw new Error(tr('body.badValue'));
        setBusy(true); await addBodyValue({ ...base, value: v, unit });
      } else {
        const v = Math.round(num(val));
        if (v < 25 || v > 250) throw new Error(tr('body.badValue'));
        setBusy(true); await addBodyValue({ ...base, value: v, unit: 'bpm' });
      }
      setSys(''); setDia(''); setVal(''); setNote(''); reload();
    } catch (e) { setErr(errMsg(e)); } finally { setBusy(false); }
  };
  const del = (x: BodyValue) => confirm(tr('body.delete'), short(x.date), async () => { await deleteBodyValue(x.id); reload(); });

  // glucose rows may be stored in either unit: show everything in the unit picked above
  const gl = (x: BodyValue) => r1(glucoseConvert(x.value ?? 0, (x.unit as GlucoseUnit) || 'mg/dL', unit));
  const rows = data ?? [];
  const pt = (f: (x: BodyValue) => number) => rows.map((x) => ({ x: parseKey(x.date).getTime(), y: f(x), label: short(x.date) }));
  const text = (x: BodyValue) => kind === 'blood_pressure' ? `${x.systolic} / ${x.diastolic} mmHg` : kind === 'blood_glucose' ? `${gl(x)} ${unit}` : `${x.value} bpm`;

  return (
    <Screen>
      <ChipRow>{KINDS.map((k) => <Chip key={k} label={tr(`body.${k}`)} active={kind === k} onPress={() => setKind(k)} />)}</ChipRow>
      <Card style={{ gap: space.md }}>
        <H>{tr('body.add')}</H>
        {kind === 'blood_pressure' ? (
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Field label={tr('body.systolic')} suffix="mmHg" value={sys} onChangeText={setSys} keyboardType="number-pad" />
            <Field label={tr('body.diastolic')} suffix="mmHg" value={dia} onChangeText={setDia} keyboardType="number-pad" />
          </View>
        ) : (
          <>
            <Field label={tr(kind === 'blood_glucose' ? 'body.blood_glucose' : 'body.resting_hr')} suffix={kind === 'blood_glucose' ? unit : 'bpm'} value={val} onChangeText={setVal} keyboardType="decimal-pad" />
            {kind === 'blood_glucose' ? <ChipRow>{(['mg/dL', 'mmol/L'] as GlucoseUnit[]).map((u) => <Chip key={u} label={u} active={unit === u} onPress={() => setUnit(u)} />)}</ChipRow> : null}
          </>
        )}
        <Field label={tr('body.note')} value={note} onChangeText={setNote} autoCapitalize="sentences" />
        <ErrorText>{err}</ErrorText>
        <Button title={tr('common.save')} onPress={save} loading={busy} disabled={kind === 'blood_pressure' ? !sys || !dia : !val} />
      </Card>

      {loading && !data ? <Spinner /> : error && !data ? <ErrorText>{error}</ErrorText> : rows.length ? (
        <>
          <Card style={{ gap: space.sm }}>
            <H>{tr('body.trend')}</H>
            {kind === 'blood_pressure' ? (
              <>
                <Text style={{ color: macroColor.protein, fontWeight: '700' }}>{tr('body.systolic')}</Text>
                <LineChart points={pt((x) => x.systolic ?? 0)} height={150} color={macroColor.protein} fmt={(n) => String(Math.round(n))} />
                <Text style={{ color: macroColor.carbs, fontWeight: '700' }}>{tr('body.diastolic')}</Text>
                <LineChart points={pt((x) => x.diastolic ?? 0)} height={150} color={macroColor.carbs} fmt={(n) => String(Math.round(n))} />
              </>
            ) : <LineChart points={pt(kind === 'blood_glucose' ? gl : (x) => x.value ?? 0)} fmt={(n) => String(r1(n))} />}
          </Card>
          <Card>
            <H>{tr('body.history')}</H>
            {[...rows].reverse().map((x, i) => (
              <View key={x.id}>
                {i ? <Divider /> : null}
                <Row title={text(x)} sub={`${short(x.date)}${x.note ? '  ·  ' + x.note : ''}`}
                  right={<Pressable hitSlop={8} onPress={() => del(x)}><Text style={{ color: t.red, fontWeight: '600' }}>{tr('common.delete')}</Text></Pressable>} />
              </View>
            ))}
          </Card>
        </>
      ) : <Empty icon="pulse-outline" text={tr('body.empty')} />}
      <Sub>{tr('body.disclaimer')}</Sub>
    </Screen>
  );
}
