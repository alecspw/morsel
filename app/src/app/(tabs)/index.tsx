import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import Swipeable from 'react-native-gesture-handler/ReanimatedSwipeable';
import { MacroBar, Ring } from '../../components/charts';
import { MoodCard } from '../../components/MoodCard';
import { YesterdayCard } from '../../components/YesterdayCard';
import { ProgramCard } from '../../components/ProgramCard';
import { Button, Card, H, IconBtn, Menu, Prompt, Screen, Spinner, Sub, Title } from '../../components/ui';
import { loc, useT } from '../../i18n';
import { addWater as logWater, dayData, deleteEntry, deleteWater } from '../../lib/api';
import { useOffline } from '../../lib/offline';
import { saveSteps, useDeviceSteps, useHealthSteps } from '../../lib/activity';
import { copyEntries, entriesFor, saveMeal, yesterdayOf } from '../../lib/diary';
import { DEFAULT_STEP_GOAL, addDays, dateKey, macroGrams, mealBudget, parseMealSplit, parseKey, volOut, volUnit } from '../../lib/nutrition';
import { errMsg, pb } from '../../lib/pb';
import { useSession } from '../../lib/session';
import { MEALS, mealLabel, type Entry, type Meal } from '../../lib/types';
import { confirm, notify, num, useLoad } from '../../lib/util';
import { macroColor, space, useTheme } from '../../theme';

const GLASS = 250;

export default function Diary() {
  const t = useTheme();
  const tr = useT();
  const router = useRouter();
  const { user } = useSession();
  const today = dateKey(new Date());
  const { date: dateParam, n: jump } = useLocalSearchParams<{ date?: string; n?: string }>();
  const [date, setDate] = useState(dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam) ? dateParam : today);
  useEffect(() => { if (dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam)) setDate(dateParam); }, [dateParam, jump]); // calendar jumps here (n makes repeat picks of one day count)
  const { tick } = useOffline();
  const { data, loading, reload } = useLoad(() => dayData(date), [date, tick]);
  const [menu, setMenu] = useState<Meal | null>(null);
  const [saving, setSaving] = useState<Meal | null>(null);
  const [stepsPrompt, setStepsPrompt] = useState(false);
  const strip = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(date, i - 3)), [date]);

  // Device pedometer (native only) writes today's count; a manual value for another day stays as typed.
  const hs = useHealthSteps(date === today);
  const ped = useDeviceSteps(date === today && !!data && hs.on === false, data?.activity?.steps ?? 0);
  const live = hs.on ? hs.steps : ped;
  const savedSteps = data?.activity?.steps ?? 0;
  const steps = date === today && live != null ? live : savedSteps;
  useEffect(() => {
    if (!user || date !== today || live == null || live === savedSteps) return;
    const h = setTimeout(() => { saveSteps(today, live, 'device', user.start_weight_kg).then(reload).catch(() => {}); }, 4000);
    return () => clearTimeout(h);
  }, [live]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!user) return null;

  const entries = data?.entries ?? [];
  const eaten = entries.reduce((a, e) => ({ kcal: a.kcal + e.kcal, protein: a.protein + e.protein, carbs: a.carbs + e.carbs, fat: a.fat + e.fat }), { kcal: 0, protein: 0, carbs: 0, fat: 0 });
  const stepGoal = user.step_goal || DEFAULT_STEP_GOAL;
  const activityKcal = data?.activity?.kcal ?? 0;
  const burned = (data?.exercises ?? []).reduce((a, e) => a + e.kcal, 0) + activityKcal;
  const goal = user.calorie_goal || 2000;
  const split = parseMealSplit(user.meal_split);
  const left = goal - eaten.kcal + burned;
  const mg = macroGrams(goal, { protein: user.protein_pct, carbs: user.carbs_pct, fat: user.fat_pct });
  const waterMl = (data?.water ?? []).reduce((a, w) => a + w.ml, 0);
  const waterGoal = user.water_goal_ml || 2000;
  const glasses = Math.max(1, Math.ceil(waterGoal / GLASS));
  const units = user.units ?? 'metric';

  const addWater = async () => { await logWater(date, GLASS); reload(); };
  const undoWater = async () => { const l = data?.water.at(-1); if (l) { await deleteWater(l.id); reload(); } };
  const delEntry = async (e: Entry) => { await deleteEntry(e.id); reload(); };
  const delEx = async (id: string) => { await pb.collection('exercises').delete(id); reload(); };

  const copy = async (list: Entry[], to: string, meal: Meal) => {
    if (!list.length) return notify(tr('diary.nothingToCopy'));
    try { await copyEntries(list, to, meal); notify(tr('diary.copied', { n: list.length })); reload(); } catch (e) { notify(errMsg(e)); }
  };
  const copyYesterday = async (meal: Meal) => copy(await entriesFor(yesterdayOf(date), meal), date, meal);
  const onSaveMeal = async (name: string) => {
    try { await saveMeal(name, entries.filter((e) => e.meal === saving)); notify(tr('diary.mealSaved', { name: name.trim() })); } catch (e) { notify(errMsg(e)); }
  };
  const onSteps = async (v: string) => {
    try { await saveSteps(date, num(v), 'manual', user.start_weight_kg); reload(); } catch (e) { notify(errMsg(e)); }
  };

  const label = date === today ? tr('common.today') : date === addDays(today, -1) ? tr('common.yesterday') : parseKey(date).toLocaleDateString(loc(), { weekday: 'long', day: 'numeric', month: 'short' });
  const menuList = entries.filter((e) => e.meal === menu);

  return (
    <Screen>
      <Title right={<><IconBtn icon="calendar-number-outline" label={tr('calendar.open')} onPress={() => router.push('/calendar')} /><IconBtn icon="reader-outline" label={tr('diary.planner')} onPress={() => router.push('/planner')} /><IconBtn icon="cart-outline" label={tr('diary.groceryList')} onPress={() => router.push('/grocery')} /></>}>{label}</Title>

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
        <Pressable hitSlop={8} onPress={() => setDate(addDays(date, -7))}><Ionicons name="chevron-back" size={22} color={t.sub} /></Pressable>
        <View style={{ flex: 1, flexDirection: 'row', justifyContent: 'space-between' }}>
          {strip.map((k) => {
            const d = parseKey(k), sel = k === date;
            return (
              <Pressable key={k} onPress={() => setDate(k)} style={{ alignItems: 'center', width: 42, paddingVertical: 8, borderRadius: 14, backgroundColor: sel ? t.primary : 'transparent' }}>
                <Text style={{ fontSize: 11, color: sel ? '#fff' : t.sub, fontWeight: '600' }}>{d.toLocaleDateString(loc(), { weekday: 'short' }).slice(0, 3)}</Text>
                <Text style={{ fontSize: 17, fontWeight: '700', color: sel ? '#fff' : k === today ? t.primary : t.text }}>{d.getDate()}</Text>
              </Pressable>
            );
          })}
        </View>
        <Pressable hitSlop={8} onPress={() => setDate(addDays(date, 7))}><Ionicons name="chevron-forward" size={22} color={t.sub} /></Pressable>
      </View>

      {loading && !data ? <Spinner /> : (
        <>
          {date === today ? <><ProgramCard /><YesterdayCard today={today} /></> : null}

          <Card onPress={() => router.push({ pathname: '/nutrients', params: { date } })}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around' }}>
              <Stat label={tr('diary.eaten')} value={Math.round(eaten.kcal)} icon="restaurant" color={t.primary} />
              <Ring size={170} stroke={15} progress={eaten.kcal / (goal + burned)} color={left < 0 ? t.red : t.primary}>
                <Text style={{ fontSize: 38, fontWeight: '800', color: left < 0 ? t.red : t.text }}>{Math.abs(Math.round(left))}</Text>
                <Sub>{left < 0 ? tr('diary.kcalOver') : tr('diary.kcalLeft')}</Sub>
              </Ring>
              <Stat label={tr('diary.burned')} value={Math.round(burned)} icon="flame" color={t.amber} />
            </View>
            <View style={{ flexDirection: 'row', gap: space.lg, marginTop: space.xl }}>
              <MacroBar label={tr('common.protein')} value={eaten.protein} goal={mg.protein} color={macroColor.protein} />
              <MacroBar label={tr('common.carbs')} value={eaten.carbs} goal={mg.carbs} color={macroColor.carbs} />
              <MacroBar label={tr('common.fat')} value={eaten.fat} goal={mg.fat} color={macroColor.fat} />
            </View>
          </Card>

          {MEALS.map((m) => {
            const list = entries.filter((e) => e.meal === m.key);
            const kcal = list.reduce((a, e) => a + e.kcal, 0);
            return (
              <Card key={m.key}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <View style={{ width: 38, height: 38, borderRadius: 13, backgroundColor: t.primary + '22', alignItems: 'center', justifyContent: 'center' }}>
                    <Ionicons name={m.icon as never} size={20} color={t.primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: t.text, fontWeight: '700', fontSize: 16 }}>{mealLabel(m.key)}</Text>
                    <Sub>{split ? tr('diary.budget', { n: Math.round(kcal), b: mealBudget(goal, split, m.key) }) : tr('diary.kcalN', { n: Math.round(kcal) })}</Sub>
                  </View>
                  <IconBtn icon="bulb-outline" label={tr('ideas.forMeal', { meal: mealLabel(m.key) })} onPress={() => router.push({ pathname: '/ideas', params: { meal: m.key, date } })} />
                  <IconBtn icon="ellipsis-horizontal" label={tr('diary.mealMenu')} onPress={() => setMenu(m.key)} />
                  <IconBtn icon="add" label={tr('diary.addTo', { meal: mealLabel(m.key) })} color={t.primary} onPress={() => router.push({ pathname: '/add-food', params: { meal: m.key, date } })} />
                </View>
                {list.map((e) => (
                  <Swipeable key={e.id} overshootRight={false}
                    renderRightActions={() => (
                      <Pressable onPress={() => delEntry(e)} style={{ backgroundColor: t.red, justifyContent: 'center', alignItems: 'center', width: 76, borderRadius: 12, marginVertical: 4 }}>
                        <Ionicons name="trash" size={20} color="#fff" />
                      </Pressable>
                    )}>
                    <Pressable onPress={() => router.push({ pathname: '/amount', params: { entry: JSON.stringify(e) } })}
                      style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 10, gap: 8, backgroundColor: t.card }}>
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: t.text, fontSize: 15, fontWeight: '600' }} numberOfLines={1}>{e.name}</Text>
                        <Sub>{tr('diary.gramsMacros', { g: Math.round(e.amount_g), p: Math.round(e.protein), c: Math.round(e.carbs), f: Math.round(e.fat) })}</Sub>
                      </View>
                      <Text style={{ color: t.text, fontWeight: '700' }}>{Math.round(e.kcal)}</Text>
                      {Platform.OS === 'web' ? <Pressable hitSlop={8} onPress={() => confirm(tr('diary.deleteEntry'), e.name, () => delEntry(e))}><Ionicons name="close" size={18} color={t.sub} /></Pressable> : null}
                    </Pressable>
                  </Swipeable>
                ))}
              </Card>
            );
          })}

          <MoodCard date={date} />

          <Card>
            <H right={<IconBtn icon="create-outline" color={t.primary} label={tr('activity.enter')} onPress={() => setStepsPrompt(true)} />}>{tr('activity.title')}</H>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg }}>
              <Ring size={84} stroke={9} progress={steps / stepGoal} color={steps >= stepGoal ? t.mint : t.blue}>
                <Ionicons name="footsteps" size={26} color={steps >= stepGoal ? t.mint : t.blue} />
              </Ring>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ color: t.text, fontSize: 22, fontWeight: '800' }}>{tr('activity.steps', { n: steps.toLocaleString(loc()) })}</Text>
                <Sub>{tr('activity.goal', { n: stepGoal.toLocaleString(loc()) })}</Sub>
                <Sub>{steps ? tr('activity.est', { n: activityKcal || 0 }) : tr('activity.none')}</Sub>
                {data?.activity ? <Sub>{data.activity.source === 'device' ? tr('activity.device') : tr('activity.manual')}</Sub> : null}
              </View>
            </View>
          </Card>

          <Card>
            <H right={<Sub>{volOut(waterMl, units)} / {volOut(waterGoal, units)} {volUnit(units)}</Sub>}>{tr('diary.water')}</H>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
              {Array.from({ length: glasses }, (_, i) => (
                <Ionicons key={i} name={waterMl >= (i + 1) * GLASS ? 'water' : 'water-outline'} size={30} color={t.blue} />
              ))}
            </View>
            <View style={{ flexDirection: 'row', gap: 10, marginTop: space.md }}>
              <Button kind="soft" title={tr('common.undo')} icon="remove" onPress={undoWater} disabled={!data?.water.length} style={{ flex: 1 }} />
              <Button title={tr('diary.glass', { vol: `${volOut(GLASS, units)} ${volUnit(units)}` })} icon="add" onPress={addWater} style={{ flex: 2 }} />
            </View>
          </Card>

          <Card>
            <H right={<IconBtn icon="add" color={t.primary} label={tr('diary.addExercise')} onPress={() => router.push({ pathname: '/exercise', params: { date } })} />}>{tr('diary.exercise')}</H>
            {data?.exercises.length ? data.exercises.map((x) => (
              <Pressable key={x.id} onLongPress={() => confirm(tr('diary.deleteExercise'), x.name, () => delEx(x.id))} style={{ flexDirection: 'row', paddingVertical: 8, alignItems: 'center' }}>
                <Ionicons name="barbell-outline" size={20} color={t.amber} />
                <Text style={{ flex: 1, marginLeft: 10, color: t.text, fontWeight: '600' }}>{x.name}  <Text style={{ color: t.sub, fontWeight: '400' }}>{tr('common.minShort', { n: x.minutes })}</Text></Text>
                <Text style={{ color: t.text, fontWeight: '700' }}>{tr('diary.kcalN', { n: x.kcal })}</Text>
                <Pressable hitSlop={8} onPress={() => confirm(tr('diary.deleteExercise'), x.name, () => delEx(x.id))} style={{ marginLeft: 10 }}><Ionicons name="close" size={18} color={t.sub} /></Pressable>
              </Pressable>
            )) : <Sub>{tr('diary.noActivity')}</Sub>}
          </Card>
        </>
      )}

      <Menu visible={!!menu} title={menu ? mealLabel(menu) : undefined} onClose={() => setMenu(null)} items={[
        { label: tr('diary.saveMeal'), icon: 'bookmark-outline', hidden: !menuList.length, onPress: () => setSaving(menu) },
        { label: tr('diary.copyToday'), icon: 'copy-outline', hidden: date === today || !menuList.length, onPress: () => menu && copy(menuList, today, menu) },
        { label: tr('diary.copyYesterday'), icon: 'arrow-redo-outline', onPress: () => menu && copyYesterday(menu) },
      ]} />
      <Prompt visible={!!saving} title={tr('diary.mealName')} initial={saving ? mealLabel(saving) : ''} submitLabel={tr('common.save')} onSubmit={onSaveMeal} onClose={() => setSaving(null)} />
      <Prompt visible={stepsPrompt} title={tr('activity.prompt')} initial={String(savedSteps || '')} keyboardType="number-pad" submitLabel={tr('common.save')} onSubmit={onSteps} onClose={() => setStepsPrompt(false)} />
    </Screen>
  );
}

function Stat({ label, value, icon, color }: { label: string; value: number; icon: keyof typeof Ionicons.glyphMap; color: string }) {
  const t = useTheme();
  return (
    <View style={{ alignItems: 'center', gap: 2 }}>
      <Ionicons name={icon} size={20} color={color} />
      <Text style={{ fontSize: 20, fontWeight: '800', color: t.text }}>{value}</Text>
      <Sub>{label}</Sub>
    </View>
  );
}
