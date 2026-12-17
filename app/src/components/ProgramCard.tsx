import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useT } from '../i18n';
import { dayNumber, programDef, programOf, programStep } from '../lib/social';
import { useSession } from '../lib/session';
import { useTheme } from '../theme';
import { Card, Sub } from './ui';

export const checkKey = (key: string, day: number) => `morsel.prog.${key}.${day}`;

/** Today's guided-program step. Renders nothing when no program is running. Mount at the top of the Diary. */
export function ProgramCard() {
  const t = useTheme();
  const tr = useT();
  const router = useRouter();
  const { user } = useSession();
  const p = programOf(user);
  const day = p ? dayNumber(p.started) : 0;
  const [done, setDone] = useState(false);
  const k = p ? checkKey(p.key, day) : '';
  useEffect(() => { if (k) AsyncStorage.getItem(k).then((v) => setDone(v === '1')); }, [k]);
  const def = p ? programDef(p.key) : null;
  if (!p || !def) return null;
  const step = day <= def.days ? programStep(p.key, day) : null;
  const toggle = () => { const v = !done; setDone(v); AsyncStorage.setItem(k, v ? '1' : '0'); };
  return (
    <Card onPress={() => router.push({ pathname: '/programs/[key]', params: { key: p.key } })} style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={{ width: 34, height: 34, borderRadius: 11, backgroundColor: t.violet + '22', alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name={def.icon as never} size={18} color={t.violet} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ color: t.text, fontWeight: '700', fontSize: 15 }} numberOfLines={1}>{tr(`prog.${p.key}.title` as never)}</Text>
          <Sub>{day <= def.days ? tr('prog.day', { n: day, total: def.days }) : tr('prog.finished')}</Sub>
        </View>
        <Ionicons name="chevron-forward" size={18} color={t.sub} />
      </View>
      {step ? (
        <>
          <Text style={{ color: t.text, fontWeight: '600', fontSize: 15 }}>{step.title}</Text>
          <Sub>{step.tip}</Sub>
          {step.check ? (
            <Pressable onPress={toggle} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2 }}>
              <Ionicons name={done ? 'checkbox' : 'square-outline'} size={22} color={done ? t.mint : t.sub} />
              <Text style={{ color: t.text, fontSize: 14, flex: 1, textDecorationLine: done ? 'line-through' : 'none' }}>{step.check}</Text>
            </Pressable>
          ) : null}
        </>
      ) : null}
    </Card>
  );
}
