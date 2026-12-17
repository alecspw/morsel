import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useT } from '../i18n';
import { Button, Chip, ChipRow, ErrorText, Field, Screen, Sub } from '../components/ui';
import { errMsg, pb, uid } from '../lib/pb';
import { num, todayKey } from '../lib/util';

const PRESETS = [['walking', 4], ['running', 10], ['cycling', 7], ['swimming', 8], ['strength', 5], ['yoga', 3]] as const;

export default function Exercise() {
  const tr = useT();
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
    <Screen footer={<Button title={tr('common.save')} onPress={save} disabled={!name || !num(min) || !num(kcal)} />}>
      <ChipRow>{PRESETS.map(([n, k]) => <Chip key={n} label={tr(`exercise.${n}`)} active={name === tr(`exercise.${n}`)} onPress={() => pick(tr(`exercise.${n}`), k)} />)}</ChipRow>
      <Field label={tr('exercise.activity')} value={name} onChangeText={setName} autoCapitalize="sentences" />
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Field label={tr('exercise.duration')} suffix="min" value={min} onChangeText={setMin} keyboardType="number-pad" />
        <Field label={tr('exercise.burned')} suffix="kcal" value={kcal} onChangeText={setKcal} keyboardType="number-pad" />
      </View>
      <Sub>{tr('exercise.note')}</Sub>
      <ErrorText>{err}</ErrorText>
    </Screen>
  );
}
