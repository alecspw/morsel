import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useT } from '../i18n';
import { Button, ErrorText, Field, Screen, Sub } from '../components/ui';
import { lenIn, lenUnit } from '../lib/nutrition';
import { errMsg, pb, uid } from '../lib/pb';
import { useSession } from '../lib/session';
import { num, todayKey } from '../lib/util';

const FIELDS = [['waist_cm', 'waist'], ['hip_cm', 'hips'], ['chest_cm', 'chest'], ['arm_cm', 'arm'], ['thigh_cm', 'thigh']] as const;

export default function Measure() {
  const router = useRouter();
  const tr = useT();
  const { user } = useSession();
  const u = user?.units ?? 'metric';
  const [v, setV] = useState<Record<string, string>>({});
  const [err, setErr] = useState('');
  const save = async () => {
    try {
      const body: Record<string, unknown> = { user: uid(), date: todayKey() };
      for (const [k] of FIELDS) if (num(v[k] ?? '')) body[k] = +lenIn(num(v[k]), u).toFixed(1);
      if (num(v.fat ?? '')) body.body_fat_pct = num(v.fat);
      await pb.collection('body_measurements').create(body);
      router.back();
    } catch (e) { setErr(errMsg(e)); }
  };
  return (
    <Screen footer={<Button title={tr('common.save')} onPress={save} disabled={!Object.values(v).some((x) => num(x))} />}>
      <Sub>{tr('measure.hint')}</Sub>
      {FIELDS.map(([k, l]) => <View key={k}><Field label={tr(`measure.${l}`)} suffix={lenUnit(u)} value={v[k] ?? ''} onChangeText={(x) => setV({ ...v, [k]: x })} keyboardType="decimal-pad" /></View>)}
      <Field label={tr('measure.bodyFat')} suffix="%" value={v.fat ?? ''} onChangeText={(x) => setV({ ...v, fat: x })} keyboardType="decimal-pad" />
      <ErrorText>{err}</ErrorText>
    </Screen>
  );
}
