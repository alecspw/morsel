import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { checkKey } from '../../components/ProgramCard';
import { Body, Button, Card, H, Screen, Sub } from '../../components/ui';
import { useT } from '../../i18n';
import { dayNumber, programDef, programOf, programStep, startProgram, setProgram } from '../../lib/social';
import { useSession } from '../../lib/session';
import { errMsg } from '../../lib/pb';
import { confirm, notify } from '../../lib/util';
import { useTheme } from '../../theme';

export default function ProgramScreen() {
  const t = useTheme();
  const tr = useT();
  const { key } = useLocalSearchParams<{ key: string }>();
  const { user, refresh } = useSession();
  const def = programDef(key);
  const cur = programOf(user);
  const running = cur?.key === key ? cur : null;
  const today = running ? dayNumber(running.started) : 0;
  const [checks, setChecks] = useState<Record<number, boolean>>({});
  useEffect(() => {
    if (!def) return;
    AsyncStorage.multiGet(Array.from({ length: def.days }, (_, i) => checkKey(key, i + 1))).then((r) => setChecks(Object.fromEntries(r.map(([, v], i) => [i + 1, v === '1']))));
  }, [def, key]);
  if (!def) return null;

  const run = async (fn: () => Promise<unknown>) => { try { await fn(); await refresh(); } catch (e) { notify(tr('common.error'), errMsg(e)); } };
  const toggle = (d: number) => { const v = !checks[d]; setChecks({ ...checks, [d]: v }); AsyncStorage.setItem(checkKey(key, d), v ? '1' : '0'); };

  return (
    <Screen>
      <Stack.Screen options={{ title: tr(`prog.${key}.title` as never) }} />
      <Card style={{ gap: 6 }}>
        <H>{tr(`prog.${key}.title` as never)}</H>
        <Body>{tr(`prog.${key}.desc` as never)}</Body>
        <Sub>{running ? (today <= def.days ? tr('prog.day', { n: today, total: def.days }) : tr('prog.finished')) : tr('prog.days', { n: def.days })}</Sub>
        <View style={{ marginTop: 8 }}>
          {running
            ? <Button kind="soft" title={tr('prog.stop')} onPress={() => confirm(tr('prog.stop'), tr('prog.stopMsg'), () => run(() => setProgram(null)), tr('prog.stop'))} />
            : <Button title={tr('prog.start')} onPress={() => run(() => startProgram(key))} />}
        </View>
      </Card>
      {Array.from({ length: def.days }, (_, i) => i + 1).map((d) => {
        const s = programStep(key, d);
        if (!s) return null;
        const isToday = running && d === today;
        const future = running ? d > today : true;
        return (
          <Card key={d} style={{ gap: 6, borderWidth: isToday ? 2 : 0, borderColor: t.primary, opacity: running && d < today && !checks[d] ? 0.7 : 1 }}>
            <Sub>{tr('prog.day', { n: d, total: def.days })}</Sub>
            <Text style={{ color: t.text, fontWeight: '700', fontSize: 16 }}>{s.title}</Text>
            {/* Upcoming tips stay readable when browsing, but the checklist only works on started days. */}
            <Body>{s.tip}</Body>
            {s.check ? (
              <Pressable disabled={future} onPress={() => toggle(d)} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, opacity: future ? 0.5 : 1 }}>
                <Ionicons name={checks[d] ? 'checkbox' : 'square-outline'} size={22} color={checks[d] ? t.mint : t.sub} />
                <Text style={{ color: t.text, fontSize: 14, flex: 1 }}>{s.check}</Text>
              </Pressable>
            ) : null}
          </Card>
        );
      })}
      <Sub>{tr('prog.tipsNote')}</Sub>
    </Screen>
  );
}
