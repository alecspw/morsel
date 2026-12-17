import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, Text, View } from 'react-native';
import Swipeable from 'react-native-gesture-handler/ReanimatedSwipeable';
import { MacroBar, Ring } from '../../components/charts';
import { Button, Card, H, IconBtn, Screen, Spinner, Sub, Title } from '../../components/ui';
import { addDays, dateKey, macroGrams, parseKey, volOut, volUnit } from '../../lib/nutrition';
import { dayData } from '../../lib/api';
import { pb, uid } from '../../lib/pb';
import { useSession } from '../../lib/session';
import { MEALS, type Entry } from '../../lib/types';
import { confirm, useLoad } from '../../lib/util';
import { macroColor, space, useTheme } from '../../theme';

const GLASS = 250;

export default function Diary() {
  const t = useTheme();
  const router = useRouter();
  const { user } = useSession();
  const today = dateKey(new Date());
  const [date, setDate] = useState(today);
  const { data, loading, reload } = useLoad(() => dayData(date), [date]);
  const strip = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(date, i - 3)), [date]);
  if (!user) return null;

  const entries = data?.entries ?? [];
  const eaten = entries.reduce((a, e) => ({ kcal: a.kcal + e.kcal, protein: a.protein + e.protein, carbs: a.carbs + e.carbs, fat: a.fat + e.fat }), { kcal: 0, protein: 0, carbs: 0, fat: 0 });
  const burned = (data?.exercises ?? []).reduce((a, e) => a + e.kcal, 0);
  const goal = user.calorie_goal || 2000;
  const left = goal - eaten.kcal + burned;
  const mg = macroGrams(goal, { protein: user.protein_pct, carbs: user.carbs_pct, fat: user.fat_pct });
  const waterMl = (data?.water ?? []).reduce((a, w) => a + w.ml, 0);
  const waterGoal = user.water_goal_ml || 2000;
  const glasses = Math.max(1, Math.ceil(waterGoal / GLASS));
  const units = user.units ?? 'metric';

  const addWater = async () => { await pb.collection('water_logs').create({ user: uid(), date, ml: GLASS }); reload(); };
  const undoWater = async () => { const l = data?.water.at(-1); if (l) { await pb.collection('water_logs').delete(l.id); reload(); } };
  const delEntry = async (e: Entry) => { await pb.collection('diary_entries').delete(e.id); reload(); };
  const delEx = async (id: string) => { await pb.collection('exercises').delete(id); reload(); };

  const label = date === today ? 'Today' : date === addDays(today, -1) ? 'Yesterday' : parseKey(date).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'short' });

  return (
    <Screen>
      <Title right={<IconBtn icon="cart-outline" label="Grocery list" onPress={() => router.push('/grocery')} />}>{label}</Title>

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
        <Pressable hitSlop={8} onPress={() => setDate(addDays(date, -7))}><Ionicons name="chevron-back" size={22} color={t.sub} /></Pressable>
        <View style={{ flex: 1, flexDirection: 'row', justifyContent: 'space-between' }}>
          {strip.map((k) => {
            const d = parseKey(k), sel = k === date;
            return (
              <Pressable key={k} onPress={() => setDate(k)} style={{ alignItems: 'center', width: 42, paddingVertical: 8, borderRadius: 14, backgroundColor: sel ? t.primary : 'transparent' }}>
                <Text style={{ fontSize: 11, color: sel ? '#fff' : t.sub, fontWeight: '600' }}>{d.toLocaleDateString(undefined, { weekday: 'short' }).slice(0, 3)}</Text>
                <Text style={{ fontSize: 17, fontWeight: '700', color: sel ? '#fff' : k === today ? t.primary : t.text }}>{d.getDate()}</Text>
              </Pressable>
            );
          })}
        </View>
        <Pressable hitSlop={8} onPress={() => setDate(addDays(date, 7))}><Ionicons name="chevron-forward" size={22} color={t.sub} /></Pressable>
      </View>

      {loading && !data ? <Spinner /> : (
        <>
          <Card>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around' }}>
              <Stat label="Eaten" value={Math.round(eaten.kcal)} icon="restaurant" color={t.primary} />
              <Ring size={170} stroke={15} progress={eaten.kcal / (goal + burned)} color={left < 0 ? t.red : t.primary}>
                <Text style={{ fontSize: 38, fontWeight: '800', color: left < 0 ? t.red : t.text }}>{Math.abs(Math.round(left))}</Text>
                <Sub>{left < 0 ? 'kcal over' : 'kcal left'}</Sub>
              </Ring>
              <Stat label="Burned" value={Math.round(burned)} icon="flame" color={t.amber} />
            </View>
            <View style={{ flexDirection: 'row', gap: space.lg, marginTop: space.xl }}>
              <MacroBar label="Protein" value={eaten.protein} goal={mg.protein} color={macroColor.protein} />
              <MacroBar label="Carbs" value={eaten.carbs} goal={mg.carbs} color={macroColor.carbs} />
              <MacroBar label="Fat" value={eaten.fat} goal={mg.fat} color={macroColor.fat} />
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
                    <Text style={{ color: t.text, fontWeight: '700', fontSize: 16 }}>{m.label}</Text>
                    <Sub>{Math.round(kcal)} kcal</Sub>
                  </View>
                  <IconBtn icon="add" label={`Add to ${m.label}`} color={t.primary} onPress={() => router.push({ pathname: '/add-food', params: { meal: m.key, date } })} />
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
                        <Sub>{Math.round(e.amount_g)} g  ·  P {Math.round(e.protein)}  C {Math.round(e.carbs)}  F {Math.round(e.fat)}</Sub>
                      </View>
                      <Text style={{ color: t.text, fontWeight: '700' }}>{Math.round(e.kcal)}</Text>
                      {Platform.OS === 'web' ? <Pressable hitSlop={8} onPress={() => confirm('Delete entry', e.name, () => delEntry(e))}><Ionicons name="close" size={18} color={t.sub} /></Pressable> : null}
                    </Pressable>
                  </Swipeable>
                ))}
              </Card>
            );
          })}

          <Card>
            <H right={<Sub>{volOut(waterMl, units)} / {volOut(waterGoal, units)} {volUnit(units)}</Sub>}>Water</H>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
              {Array.from({ length: glasses }, (_, i) => (
                <Ionicons key={i} name={waterMl >= (i + 1) * GLASS ? 'water' : 'water-outline'} size={30} color={t.blue} />
              ))}
            </View>
            <View style={{ flexDirection: 'row', gap: 10, marginTop: space.md }}>
              <Button kind="soft" title="Undo" icon="remove" onPress={undoWater} disabled={!data?.water.length} style={{ flex: 1 }} />
              <Button title={`Glass (${volOut(GLASS, units)} ${volUnit(units)})`} icon="add" onPress={addWater} style={{ flex: 2 }} />
            </View>
          </Card>

          <Card>
            <H right={<IconBtn icon="add" color={t.primary} label="Add exercise" onPress={() => router.push({ pathname: '/exercise', params: { date } })} />}>Exercise</H>
            {data?.exercises.length ? data.exercises.map((x) => (
              <Pressable key={x.id} onLongPress={() => confirm('Delete exercise', x.name, () => delEx(x.id))} style={{ flexDirection: 'row', paddingVertical: 8, alignItems: 'center' }}>
                <Ionicons name="barbell-outline" size={20} color={t.amber} />
                <Text style={{ flex: 1, marginLeft: 10, color: t.text, fontWeight: '600' }}>{x.name}  <Text style={{ color: t.sub, fontWeight: '400' }}>{x.minutes} min</Text></Text>
                <Text style={{ color: t.text, fontWeight: '700' }}>{x.kcal} kcal</Text>
                <Pressable hitSlop={8} onPress={() => confirm('Delete exercise', x.name, () => delEx(x.id))} style={{ marginLeft: 10 }}><Ionicons name="close" size={18} color={t.sub} /></Pressable>
              </Pressable>
            )) : <Sub>No activity logged. Burned calories add to what you can eat today.</Sub>}
          </Card>
        </>
      )}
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
