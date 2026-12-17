import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, Switch, Text, View } from 'react-native';
import { Button, Card, Divider, ErrorText, Field, H, Row, Screen, Segmented, Sub, Title } from '../../components/ui';
import { Units, volOut, volUnit, weightOut, weightUnit } from '../../lib/nutrition';
import { Health, errMsg, health, pb, uid } from '../../lib/pb';
import { getPrefs, setPrefs, setWaterReminders, type Prefs } from '../../lib/reminders';
import { useSession } from '../../lib/session';
import { confirm, notify, num } from '../../lib/util';
import { useTheme } from '../../theme';

const COLLECTIONS = ['diary_entries', 'weights', 'body_measurements', 'water_logs', 'fasts', 'exercises', 'grocery_items', 'favorites'];

export default function Profile() {
  const t = useTheme();
  const router = useRouter();
  const { user, refresh, logout } = useSession();
  const [prefs, setP] = useState<Prefs>({ fastAlert: true, waterAlert: false });
  const [h, setH] = useState<Health | null | false>(null);
  const [water, setWater] = useState(String(user?.water_goal_ml ?? 2000));
  const [err, setErr] = useState('');
  useEffect(() => { getPrefs().then(setP); health().then(setH).catch(() => setH(false)); }, []);
  if (!user) return null;
  const u = user.units ?? 'metric';

  const setUnits = async (v: Units) => { await pb.collection('users').update(uid(), { units: v }); refresh(); };
  const saveWater = async () => {
    const ml = Math.round(u === 'imperial' ? num(water) * 29.5735 : num(water));
    if (ml < 500 || ml > 8000) return setErr('Water goal should be between 500 and 8000 ml');
    setErr(''); await pb.collection('users').update(uid(), { water_goal_ml: ml }); refresh();
  };
  const toggle = async (k: keyof Prefs, v: boolean) => {
    const next = { ...prefs, [k]: v };
    if (k === 'waterAlert' && !(await setWaterReminders(v)) && v) { notify('Notifications unavailable', Platform.OS === 'web' ? 'Reminders need the mobile app.' : 'Allow notifications in system settings.'); return; }
    setP(next); await setPrefs(next);
  };

  const exportData = async () => {
    try {
      const out: Record<string, unknown> = { exported_at: new Date().toISOString(), profile: pb.authStore.record };
      const f = pb.filter('user = {:u}', { u: uid() });
      for (const c of COLLECTIONS) out[c] = await pb.collection(c).getFullList({ filter: f, batch: 500 });
      out.foods = await pb.collection('foods').getFullList({ filter: pb.filter('owner = {:u}', { u: uid() }) });
      out.recipes = await pb.collection('recipes').getFullList({ filter: pb.filter('owner = {:u}', { u: uid() }) });
      const json = JSON.stringify(out, null, 2);
      if (Platform.OS === 'web') {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
        a.download = 'morsel-export.json'; a.click(); URL.revokeObjectURL(a.href);
      } else {
        const file = new File(Paths.cache, 'morsel-export.json');
        if (file.exists) file.delete();
        file.create(); file.write(json);
        await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: 'Export Morsel data' });
      }
    } catch (e) { notify('Export failed', errMsg(e)); }
  };
  const del = () => confirm('Delete account', 'This permanently deletes your account and all of your data on this server. It cannot be undone.', async () => {
    try { await pb.collection('users').delete(uid()); pb.authStore.clear(); } catch (e) { notify('Could not delete account', errMsg(e)); }
  }, 'Delete forever');

  return (
    <Screen>
      <Title>Profile</Title>
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: t.coral, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: '#fff', fontSize: 24, fontWeight: '800' }}>{(user.name || user.email || '?')[0].toUpperCase()}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ color: t.text, fontSize: 19, fontWeight: '700' }}>{user.name || 'Morsel user'}</Text>
          <Sub>{user.email}</Sub>
        </View>
      </Card>

      <Card>
        <Row icon="flag-outline" title="Goals & macros" sub={`${user.calorie_goal} kcal  ·  ${weightOut(user.goal_weight_kg, u)} ${weightUnit(u)} goal`} onPress={() => router.push('/goals')} />
        <Divider />
        <Row icon="cart-outline" color={t.mint} title="Grocery list" onPress={() => router.push('/grocery')} />
      </Card>

      <Card style={{ gap: 12 }}>
        <H>Units</H>
        <Segmented value={u} onChange={setUnits} options={[{ key: 'metric', label: 'Metric (kg, cm, ml)' }, { key: 'imperial', label: 'Imperial (lb, in, fl oz)' }]} />
        <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-end' }}>
          <Field label="Daily water goal" suffix={volUnit(u)} value={water === String(user.water_goal_ml) ? String(volOut(user.water_goal_ml, u)) : water} onChangeText={setWater} keyboardType="decimal-pad" />
          <Button kind="soft" title="Save" onPress={saveWater} />
        </View>
        <ErrorText>{err}</ErrorText>
      </Card>

      <Card>
        <H>Reminders</H>
        <Row icon="timer-outline" title="Fast complete" sub="Alert when your fasting goal is reached" right={<Switch value={prefs.fastAlert} onValueChange={(v) => toggle('fastAlert', v)} trackColor={{ true: t.primary }} />} />
        <Divider />
        <Row icon="water-outline" color={t.blue} title="Water reminders" sub="Six gentle nudges between 10:00 and 20:00" right={<Switch value={prefs.waterAlert} onValueChange={(v) => toggle('waterAlert', v)} trackColor={{ true: t.primary }} />} />
        {Platform.OS === 'web' ? <Sub style={{ marginTop: 6 }}>Reminders run on iOS and Android only.</Sub> : null}
      </Card>

      <Card>
        <H>Server</H>
        <Row icon="server-outline" color={t.violet} title={pb.baseURL} sub={h === null ? 'Checking...' : h ? `Online  ·  AI estimates ${h.ai ? 'enabled' : 'not configured'}` : 'Unreachable'} />
      </Card>

      <Card>
        <Row icon="download-outline" title="Export my data" sub="Everything you logged, as JSON" onPress={exportData} />
        <Divider />
        <Row icon="information-circle-outline" color={t.sub} title="About and licence" onPress={() => router.push('/about')} />
      </Card>

      <Button kind="soft" icon="log-out-outline" title="Log out" onPress={logout} />
      <Button kind="ghost" title="Delete account" onPress={del} style={{ marginTop: -8 }} />
    </Screen>
  );
}
