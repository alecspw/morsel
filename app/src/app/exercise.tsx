import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Button, Chip, ChipRow, ErrorText, Field, Screen, Sub } from '../components/ui';
import { errMsg, pb, uid } from '../lib/pb';
import { num, todayKey } from '../lib/util';

const PRESETS = [['Walking', 4], ['Running', 10], ['Cycling', 7], ['Swimming', 8], ['Strength training', 5], ['Yoga', 3]] as const;

export default function Exercise() {
  const { date } = useLocalSearchParams<{ date?: string }>();
  const router = useRouter();
  const [name, setName] = useState('');
  const [min, setMin] = useState('30');
  const [kcal, setKcal] = useState('');
  const [err, setErr] = useState('');
  const pick = (n: string, perMin: number) => { setName(n); setKcal(String(Math.round(perMin * num(min)))); };
  const save = async () => {
    try {
      await pb.collection('exercises').create({ user: uid(), date: date || todayKey(), name, minutes: num(min), kcal: Math.round(num(kcal)) });
      router.back();
    } catch (e) { setErr(errMsg(e)); }
  };
  return (
    <Screen footer={<Button title="Save" onPress={save} disabled={!name || !num(min) || !num(kcal)} />}>
      <ChipRow>{PRESETS.map(([n, k]) => <Chip key={n} label={n} active={name === n} onPress={() => pick(n, k)} />)}</ChipRow>
      <Field label="Activity" value={name} onChangeText={setName} autoCapitalize="sentences" />
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Field label="Duration" suffix="min" value={min} onChangeText={setMin} keyboardType="number-pad" />
        <Field label="Energy burned" suffix="kcal" value={kcal} onChangeText={setKcal} keyboardType="number-pad" />
      </View>
      <Sub>Presets give a rough estimate per minute; adjust to what your watch or machine reports.</Sub>
      <ErrorText>{err}</ErrorText>
    </Screen>
  );
}
