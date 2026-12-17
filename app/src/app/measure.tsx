import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Button, ErrorText, Field, Screen, Sub } from '../components/ui';
import { lenIn, lenUnit } from '../lib/nutrition';
import { errMsg, pb, uid } from '../lib/pb';
import { useSession } from '../lib/session';
import { num, todayKey } from '../lib/util';

const FIELDS = [['waist_cm', 'Waist'], ['hip_cm', 'Hips'], ['chest_cm', 'Chest'], ['arm_cm', 'Arm'], ['thigh_cm', 'Thigh']] as const;

export default function Measure() {
  const router = useRouter();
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
    <Screen footer={<Button title="Save" onPress={save} disabled={!Object.values(v).some((x) => num(x))} />}>
      <Sub>Fill in what you measured today; leave the rest blank.</Sub>
      {FIELDS.map(([k, l]) => <View key={k}><Field label={l} suffix={lenUnit(u)} value={v[k] ?? ''} onChangeText={(x) => setV({ ...v, [k]: x })} keyboardType="decimal-pad" /></View>)}
      <Field label="Body fat" suffix="%" value={v.fat ?? ''} onChangeText={(x) => setV({ ...v, fat: x })} keyboardType="decimal-pad" />
      <ErrorText>{err}</ErrorText>
    </Screen>
  );
}
