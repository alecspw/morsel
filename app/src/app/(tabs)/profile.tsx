import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, Switch, Text, View } from 'react-native';
import { ProgramCard } from '../../components/ProgramCard';
import { Button, Card, Chip, ChipRow, Divider, ErrorText, Field, H, Row, Screen, Segmented, Stepper, Sub, Title } from '../../components/ui';
import { LANGS, getLang, useT, type Lang } from '../../i18n';
import { Units, shiftTime, volOut, volUnit, weightOut, weightUnit } from '../../lib/nutrition';
import { Health, errMsg, health, pb, uid } from '../../lib/pb';
import { healthEnabled, isAvailable, requestPermissions, setHealthEnabled } from '../../lib/health';
import { getPrefs, scheduleMealReminders, setPrefs, setWaterReminders, type Prefs } from '../../lib/reminders';
import { MEALS, mealLabel, type Meal } from '../../lib/types';
import { useSession } from '../../lib/session';
import { confirm, notify, num } from '../../lib/util';
import { useTheme } from '../../theme';

const COLLECTIONS = ['diary_entries', 'weights', 'body_measurements', 'water_logs', 'fasts', 'exercises', 'grocery_items', 'favorites', 'meals', 'meal_plan', 'activity'];
const DEFAULT_TIME: Record<Meal, string> = { breakfast: '08:00', lunch: '12:30', dinner: '19:00', snack: '16:00' };

export default function Profile() {
  const t = useTheme();
  const tr = useT();
  const router = useRouter();
  const { user, refresh, logout } = useSession();
  const [prefs, setP] = useState<Prefs>({ fastAlert: true, waterAlert: false });
  const [h, setH] = useState<Health | null | false>(null);
  const [water, setWater] = useState(String(user?.water_goal_ml ?? 2000));
  const [err, setErr] = useState('');
  const [hOn, setHOn] = useState(false);
  const [hOk, setHOk] = useState(false);
  useEffect(() => { healthEnabled().then(setHOn); isAvailable().then(setHOk); }, []);
  useEffect(() => { getPrefs().then(setP); health().then(setH).catch(() => setH(false)); }, []);
  if (!user) return null;
  const u = user.units ?? 'metric';

  const setLanguage = async (v: Lang) => { await pb.collection('users').update(uid(), { language: v }); refresh(); };
  const mr = user.meal_reminders ?? {};
  const setMeals = async (next: Partial<Record<Meal, string>>) => {
    if (!(await scheduleMealReminders(next)) && Object.keys(next).length) { notify(tr('profile.notifOff'), Platform.OS === 'web' ? tr('profile.notifWeb') : tr('profile.notifSettings')); return; }
    await pb.collection('users').update(uid(), { meal_reminders: next }); refresh();
  };
  const setUnits = async (v: Units) => { await pb.collection('users').update(uid(), { units: v }); refresh(); };
  const saveWater = async () => {
    const ml = Math.round(u === 'imperial' ? num(water) * 29.5735 : num(water));
    if (ml < 500 || ml > 8000) return setErr(tr('profile.waterRange'));
    setErr(''); await pb.collection('users').update(uid(), { water_goal_ml: ml }); refresh();
  };
  const toggle = async (k: keyof Prefs, v: boolean) => {
    const next = { ...prefs, [k]: v };
    if (k === 'waterAlert' && !(await setWaterReminders(v)) && v) { notify(tr('profile.notifOff'), Platform.OS === 'web' ? tr('profile.notifWeb') : tr('profile.notifSettings')); return; }
    setP(next); await setPrefs(next);
  };

  const toggleHealth = async (v: boolean) => {
    if (v && !(await requestPermissions())) { notify(tr('profile.healthDenied')); return; }
    await setHealthEnabled(v); setHOn(v);
  };
  const exportData = async () => {
    try {
      const out: Record<string, unknown> = { version: 1, exported_at: new Date().toISOString(), profile: pb.authStore.record };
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
        await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: tr('profile.exportTitle') });
      }
    } catch (e) { notify(tr('profile.exportFail'), errMsg(e)); }
  };
  const del = () => confirm(tr('profile.deleteAccount'), tr('profile.deleteMsg'), async () => {
    try { await pb.collection('users').delete(uid()); pb.authStore.clear(); } catch (e) { notify(tr('profile.deleteFail'), errMsg(e)); }
  }, tr('profile.deleteForever'));

  return (
    <Screen>
      <Title>{tr('tab.profile')}</Title>
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: t.coral, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: '#fff', fontSize: 24, fontWeight: '800' }}>{(user.name || user.email || '?')[0].toUpperCase()}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ color: t.text, fontSize: 19, fontWeight: '700' }}>{user.name || tr('profile.defaultName')}</Text>
          <Sub>{user.email}</Sub>
        </View>
      </Card>

      <ProgramCard />

      <Card>
        <H>{tr('social.community')}</H>
        <Row icon="trophy-outline" color={t.amber} title={tr('social.challenges')} sub={tr('social.challengesSub')} onPress={() => router.push('/challenges')} />
        <Divider />
        <Row icon="rocket-outline" color={t.violet} title={tr('social.programs')} sub={tr('social.programsSub')} onPress={() => router.push('/programs')} />
        <Divider />
        <Row icon="people-circle-outline" color={t.blue} title={tr('social.friends')} sub={tr('social.friendsSub')} onPress={() => router.push('/friends')} />
      </Card>

      <Card>
        <H>{tr('social.health')}</H>
        <Row icon="calendar-number-outline" title={tr('social.calendar')} sub={tr('social.calendarSub')} onPress={() => router.push('/calendar' as never)} />
        <Divider />
        <Row icon="body-outline" color={t.mint} title={tr('social.body')} sub={tr('social.bodySub')} onPress={() => router.push('/body-values' as never)} />
        <Divider />
        <Row icon="bulb-outline" color={t.amber} title={tr('social.ideas')} sub={tr('social.ideasSub')} onPress={() => router.push('/ideas' as never)} />
      </Card>

      <Card>
        <Row icon="flag-outline" title={tr('profile.goalsRow')} sub={tr('profile.goalSub', { kcal: user.calorie_goal, w: weightOut(user.goal_weight_kg, u), unit: weightUnit(u) })} onPress={() => router.push('/goals')} />
        <Divider />
        <Row icon="cart-outline" color={t.mint} title={tr('profile.grocery')} onPress={() => router.push('/grocery')} />
        <Divider />
        <Row icon="calendar-outline" color={t.violet} title={tr('profile.planner')} onPress={() => router.push('/planner')} />
        <Divider />
        <Row icon="bookmark-outline" color={t.amber} title={tr('profile.savedMeals')} onPress={() => router.push('/saved-meals')} />
        <Divider />
        <Row icon="people-outline" color={t.blue} title={tr('profile.household')} onPress={() => router.push('/household')} />
      </Card>

      <Card style={{ gap: 12 }}>
        <H>{tr('profile.units')}</H>
        <Segmented value={u} onChange={setUnits} options={[{ key: 'metric', label: tr('profile.metric') }, { key: 'imperial', label: tr('profile.imperial') }]} />
        <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-end' }}>
          <Field label={tr('profile.waterGoal')} suffix={volUnit(u)} value={water === String(user.water_goal_ml) ? String(volOut(user.water_goal_ml, u)) : water} onChangeText={setWater} keyboardType="decimal-pad" />
          <Button kind="soft" title={tr('common.save')} onPress={saveWater} />
        </View>
        <ErrorText>{err}</ErrorText>
      </Card>

      <Card>
        <H>{tr('profile.reminders')}</H>
        <Row icon="timer-outline" title={tr('profile.fastDone')} sub={tr('profile.fastDoneSub')} right={<Switch value={prefs.fastAlert} onValueChange={(v) => toggle('fastAlert', v)} trackColor={{ true: t.primary }} />} />
        <Divider />
        <Row icon="water-outline" color={t.blue} title={tr('profile.water')} sub={tr('profile.waterSub')} right={<Switch value={prefs.waterAlert} onValueChange={(v) => toggle('waterAlert', v)} trackColor={{ true: t.primary }} />} />
        {Platform.OS === 'web' ? <Sub style={{ marginTop: 6 }}>{tr('profile.webReminders')}</Sub> : null}
      </Card>

      <Card>
        <H>{tr('profile.mealReminders')}</H>
        <Sub style={{ marginBottom: 6 }}>{tr('profile.mealRemindersSub')}</Sub>
        {MEALS.map((m, i) => {
          const at = mr[m.key];
          return (
            <View key={m.key}>
              {i ? <Divider /> : null}
              <Row icon={m.icon as never} title={mealLabel(m.key)}
                right={<View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  {at ? <Stepper label={at} onMinus={() => setMeals({ ...mr, [m.key]: shiftTime(at, -30) })} onPlus={() => setMeals({ ...mr, [m.key]: shiftTime(at, 30) })} /> : null}
                  <Switch value={!!at} onValueChange={(v) => { const { [m.key]: _x, ...rest } = mr; setMeals(v ? { ...rest, [m.key]: DEFAULT_TIME[m.key] } : rest); }} trackColor={{ true: t.primary }} />
                </View>} />
            </View>
          );
        })}
      </Card>

      <Card>
        <Row icon="heart-outline" color={t.red} title={tr('profile.health')} sub={hOk ? tr('profile.healthSub') : tr('profile.healthUnavailable')}
          right={<Switch value={hOn} disabled={!hOk} onValueChange={toggleHealth} trackColor={{ true: t.primary }} />} />
      </Card>

      <Card style={{ gap: 12 }}>
        <H>{tr('profile.language')}</H>
        <ChipRow>{LANGS.map((l) => <Chip key={l.key} label={l.label} active={getLang() === l.key} onPress={() => setLanguage(l.key)} />)}</ChipRow>
      </Card>

      <Card>
        <H>{tr('profile.server')}</H>
        <Row icon="server-outline" color={t.violet} title={pb.baseURL} sub={h === null ? tr('profile.checking') : h ? tr('profile.online', { state: h.ai ? tr('profile.aiOn') : tr('profile.aiOff') }) : tr('profile.unreachable')} />
      </Card>

      <Card>
        <Row icon="download-outline" title={tr('profile.export')} sub={tr('profile.exportSub')} onPress={exportData} />
        <Divider />
        <Divider />
        <Row icon="cloud-upload-outline" color={t.blue} title={tr('profile.import')} sub={tr('profile.importSub')} onPress={() => router.push('/import')} />
        <Divider />
        <Row icon="information-circle-outline" color={t.sub} title={tr('profile.about')} onPress={() => router.push('/about')} />
      </Card>

      <Button kind="soft" icon="log-out-outline" title={tr('profile.logout')} onPress={logout} />
      <Button kind="ghost" title={tr('profile.deleteAccount')} onPress={del} style={{ marginTop: -8 }} />
    </Screen>
  );
}
