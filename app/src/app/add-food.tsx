import { Ionicons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { VoiceButton, canRecord } from '../components/VoiceButton';
import { Button, Card, Chip, ChipRow, Empty, ErrorText, Field, Row, Screen, Segmented, Spinner, Stepper, Sub } from '../components/ui';
import { useT } from '../i18n';
import { logSavedMeal, savedMeals } from '../lib/diary';
import { addEntry, aiEstimate, ensureFood, favorites, lookupBarcode, recentFoods, scanLabel, searchFoods } from '../lib/api';
import { errMsg, health } from '../lib/pb';
import { MEALS, mealLabel, type Food, type Ingredient, type Meal, type SavedMeal } from '../lib/types';
import { num, todayKey, useLoad } from '../lib/util';
import { macroColor, space, useTheme } from '../theme';

type Tab = 'search' | 'scan' | 'ai' | 'custom' | 'quick';

export default function AddFood() {
  const tr = useT();
  const p = useLocalSearchParams<{ meal?: Meal; date?: string }>();
  const [meal, setMeal] = useState<Meal>(p.meal ?? 'breakfast');
  const date = p.date || todayKey();
  const [tab, setTab] = useState<Tab>('search');
  return (
    <Screen>
      <ChipRow>{MEALS.map((m) => <Chip key={m.key} label={mealLabel(m.key)} active={meal === m.key} onPress={() => setMeal(m.key)} />)}</ChipRow>
      <Segmented value={tab} onChange={setTab} options={[{ key: 'search', label: tr('add.search') }, { key: 'scan', label: tr('add.scan') }, { key: 'ai', label: tr('add.ai') }, { key: 'custom', label: tr('add.custom') }, { key: 'quick', label: tr('add.quick') }]} />
      {tab === 'search' ? <SearchTab meal={meal} date={date} /> : null}
      {tab === 'scan' ? <ScanTab meal={meal} date={date} /> : null}
      {tab === 'ai' ? <AiTab meal={meal} date={date} /> : null}
      {tab === 'custom' ? <CustomTab meal={meal} date={date} /> : null}
      {tab === 'quick' ? <QuickTab meal={meal} date={date} /> : null}
    </Screen>
  );
}

type TP = { meal: Meal; date: string };
function usePick({ meal, date }: TP) {
  const router = useRouter();
  return (food: Food) => router.push({ pathname: '/amount', params: { food: JSON.stringify(food), meal, date } });
}

function FoodRow({ f, onPress }: { f: Food; onPress: () => void }) {
  return <Row title={f.name} sub={`${f.brand ? f.brand + '  ·  ' : ''}${Math.round(f.kcal_100g)} kcal / 100 g`} onPress={onPress} />;
}

function SearchTab(tp: TP) {
  const t = useTheme();
  const tr = useT();
  const pick = usePick(tp);
  const router = useRouter();
  const [q, setQ] = useState('');
  const [res, setRes] = useState<Food[] | null>(null);
  const [busy, setBusy] = useState(false);
  const seq = useRef(0);
  const [sub, setSub] = useState<'recent' | 'fav' | 'meals'>('recent');
  const recent = useLoad(recentFoods);
  const fav = useLoad(favorites);

  useEffect(() => {
    if (!q.trim()) { setRes(null); return; }
    const id = ++seq.current;
    setBusy(true);
    const h = setTimeout(async () => {
      const r = await searchFoods(q);
      if (id === seq.current) { setRes(r); setBusy(false); }
    }, 400);
    return () => clearTimeout(h);
  }, [q]);

  const pickRecipe = (id: string) => router.push({ pathname: '/recipe/[id]', params: { id } });
  return (
    <>
      <Field value={q} onChangeText={setQ} placeholder={tr('add.searchPh')} autoCorrect={false} returnKeyType="search" />
      {q.trim() ? null : <Button kind="soft" icon="bulb-outline" title={tr('ideas.open')} onPress={() => router.push({ pathname: '/ideas', params: { meal: tp.meal, date: tp.date } })} />}
      {q.trim() ? (
        busy && !res ? <Spinner /> : res?.length ? <Card>{res.map((f, i) => <FoodRow key={(f.id ?? f.barcode ?? '') + i} f={f} onPress={() => pick(f)} />)}</Card>
          : <Empty icon="search-outline" text={tr('add.nothing')} />
      ) : (
        <>
          <ChipRow><Chip label={tr('add.recent')} active={sub === 'recent'} icon="time-outline" onPress={() => setSub('recent')} /><Chip label={tr('add.favorites')} active={sub === 'fav'} icon="heart-outline" onPress={() => setSub('fav')} /><Chip label={tr('add.meals')} active={sub === 'meals'} icon="bookmark-outline" onPress={() => setSub('meals')} /></ChipRow>
          {sub === 'recent' ? (
            recent.data?.length ? <Card>{recent.data.map((f, i) => <FoodRow key={i} f={f} onPress={() => pick(f)} />)}</Card> : <Empty icon="time-outline" text={tr('add.recentEmpty')} />
          ) : sub === 'meals' ? <MealsSource {...tp} /> : fav.data?.length ? (
            <Card>
              {fav.data.map((x) => x.expand?.food ? <FoodRow key={x.id} f={x.expand.food} onPress={() => pick(x.expand!.food!)} />
                : x.expand?.recipe ? <Row key={x.id} icon="restaurant-outline" title={x.expand.recipe.name} sub={tr('add.recipe')} onPress={() => pickRecipe(x.expand!.recipe!.id)} /> : null)}
            </Card>
          ) : <Empty icon="heart-outline" text={tr('add.favEmpty')} />}
        </>
      )}
      <Text style={{ color: t.sub, fontSize: 12 }}>{tr('add.offNote')}</Text>
    </>
  );
}

function ScanTab(tp: TP) {
  const t = useTheme();
  const tr = useT();
  const pick = usePick(tp);
  const [perm, ask] = useCameraPermissions();
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const last = useRef('');

  const find = async (c: string) => {
    if (busy || !c) return;
    setBusy(true); setMsg('');
    try {
      const f = await lookupBarcode(c);
      if (f) pick(f); else setMsg(tr('add.noProduct', { code: c }));
    } catch (e) { setMsg(errMsg(e)); } finally { setBusy(false); }
  };
  return (
    <>
      {perm?.granted ? (
        <View style={{ height: 280, borderRadius: 20, overflow: 'hidden', backgroundColor: '#000' }}>
          <CameraView style={{ flex: 1 }} facing="back"
            barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e', 'code128'] }}
            onBarcodeScanned={({ data }) => { if (data !== last.current) { last.current = data; find(data); } }} />
          <View pointerEvents="none" style={{ position: 'absolute', top: 90, left: 40, right: 40, height: 100, borderWidth: 3, borderColor: '#fff', borderRadius: 16, opacity: 0.8 }} />
        </View>
      ) : (
        <Card style={{ alignItems: 'center', gap: 10 }}>
          <Ionicons name="barcode-outline" size={40} color={t.sub} />
          <Sub style={{ textAlign: 'center' }}>{tr('add.cameraHelp')}</Sub>
          <Button title={tr('add.enableCamera')} kind="soft" onPress={ask} />
        </Card>
      )}
      <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-end' }}>
        <Field label={tr('add.barcode')} value={code} onChangeText={setCode} keyboardType="number-pad" />
        <Button title={tr('add.lookUp')} onPress={() => find(code)} loading={busy} disabled={code.length < 6} />
      </View>
      {msg ? <ErrorText>{msg}</ErrorText> : null}
      {last.current && !busy ? <Button kind="ghost" title={tr('add.scanAgain')} onPress={() => { last.current = ''; setMsg(''); }} /> : null}
    </>
  );
}

type Draft = { name: string; amount_g: string; kcal: string; protein: string; carbs: string; fat: string };
const toDraft = (i: Ingredient): Draft => ({ name: i.name, amount_g: String(i.amount_g), kcal: String(i.kcal), protein: String(i.protein), carbs: String(i.carbs), fat: String(i.fat) });

function AiTab({ meal, date }: TP) {
  const t = useTheme();
  const tr = useT();
  const router = useRouter();
  const [ai, setAi] = useState<boolean | null>(null);
  const [stt, setStt] = useState(false);
  const [text, setText] = useState('');
  const [img, setImg] = useState<{ uri: string; b64: string; mime: string } | null>(null);
  const [items, setItems] = useState<Draft[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => { health().then((h) => { setAi(h.ai); setStt(!!h.stt); }).catch(() => setAi(false)); }, []);

  const snap = async (camera: boolean) => {
    const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], base64: true, quality: 0.5 };
    const r = camera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    const a = r.assets?.[0];
    if (!r.canceled && a?.base64) setImg({ uri: a.uri, b64: a.base64, mime: a.mimeType ?? 'image/jpeg' });
  };
  const run = async (said?: string) => {
    const q = said ?? text;
    setBusy(true); setErr('');
    try {
      const r = await aiEstimate(img ? { image_base64: img.b64, mime: img.mime, text: q || undefined } : { text: q });
      if (!r.length) setErr(tr('add.aiNothing'));
      setItems(r.map(toDraft));
    } catch (e) {
      setErr((e as { status?: number }).status === 503 ? tr('add.aiNotConfigured') : errMsg(e));
    } finally { setBusy(false); }
  };
  const upd = (i: number, k: keyof Draft, v: string) => setItems((a) => a!.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  const addAll = async () => {
    setBusy(true);
    try {
      for (const d of items!) {
        const f: Food = { name: d.name, kcal_100g: 0, protein_100g: 0, carbs_100g: 0, fat_100g: 0, source: 'ai' };
        const g = num(d.amount_g) || 100;
        Object.assign(f, { kcal_100g: Math.round((num(d.kcal) / g) * 100), protein_100g: +((num(d.protein) / g) * 100).toFixed(1), carbs_100g: +((num(d.carbs) / g) * 100).toFixed(1), fat_100g: +((num(d.fat) / g) * 100).toFixed(1), serving_g: g });
        await addEntry({ date, meal, food: await ensureFood(f), name: d.name, amount_g: g, kcal: Math.round(num(d.kcal)), protein: num(d.protein), carbs: num(d.carbs), fat: num(d.fat) });
      }
      router.dismissAll();
    } catch (e) { setErr(errMsg(e)); setBusy(false); }
  };

  if (ai === false) return <Empty icon="sparkles-outline" text={tr('add.aiOff')} />;
  if (items) {
    return (
      <>
        <Sub>{tr('add.aiReview')}</Sub>
        {items.map((d, i) => (
          <Card key={i} style={{ gap: 10 }}>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Field value={d.name} onChangeText={(v) => upd(i, 'name', v)} autoCapitalize="sentences" />
              <Pressable hitSlop={8} onPress={() => setItems(items.filter((_, j) => j !== i))} style={{ justifyContent: 'center' }}><Ionicons name="trash-outline" size={20} color={t.sub} /></Pressable>
            </View>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Field label={tr('add.grams')} value={d.amount_g} onChangeText={(v) => upd(i, 'amount_g', v)} keyboardType="decimal-pad" />
              <Field label={tr('common.kcal')} value={d.kcal} onChangeText={(v) => upd(i, 'kcal', v)} keyboardType="decimal-pad" />
            </View>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Field label={tr('common.protein')} value={d.protein} onChangeText={(v) => upd(i, 'protein', v)} keyboardType="decimal-pad" />
              <Field label={tr('common.carbs')} value={d.carbs} onChangeText={(v) => upd(i, 'carbs', v)} keyboardType="decimal-pad" />
              <Field label={tr('common.fat')} value={d.fat} onChangeText={(v) => upd(i, 'fat', v)} keyboardType="decimal-pad" />
            </View>
          </Card>
        ))}
        <ErrorText>{err}</ErrorText>
        <Button title={items.length === 1 ? tr('add.addOneItem') : tr('add.addNItems', { n: items.length })} onPress={addAll} loading={busy} disabled={!items.length} />
        <Button kind="ghost" title={tr('add.startOver')} onPress={() => setItems(null)} />
      </>
    );
  }
  return (
    <>
      <Field label={tr('add.describe')} value={text} onChangeText={setText} multiline placeholder={tr('add.describePh')} autoCapitalize="sentences" style={{ minHeight: 90, textAlignVertical: 'top' }} />
      {img ? <Image source={{ uri: img.uri }} style={{ height: 180, borderRadius: 16 }} /> : null}
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Button kind="soft" icon="camera-outline" title={tr('add.photo')} onPress={() => snap(true)} style={{ flex: 1 }} />
        <Button kind="soft" icon="images-outline" title={tr('add.library')} onPress={() => snap(false)} style={{ flex: 1 }} />
      </View>
      {stt && canRecord ? <VoiceButton onError={setErr} onText={(v) => { setText(v); setErr(''); run(v); }} /> : null}
      <ErrorText>{err}</ErrorText>
      <Button icon="sparkles" title={tr('add.estimate')} onPress={() => run()} loading={busy} disabled={!text.trim() && !img} />
      <Sub>{tr('add.aiPrivacy')}</Sub>
    </>
  );
}

function CustomTab(tp: TP) {
  const tr = useT();
  const [ai, setAi] = useState(false);
  useEffect(() => { health().then((h) => setAi(h.ai)).catch(() => {}); }, []);
  const pick = usePick(tp);
  const [f, setF] = useState({ name: '', brand: '', kcal: '', protein: '', carbs: '', fat: '', sugar: '', fiber: '', satfat: '', salt: '', serving: '', label: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [scanned, setScanned] = useState(false);
  const s = (k: keyof typeof f) => (v: string) => setF((o) => ({ ...o, [k]: v }));
  const scan = async (camera: boolean) => {
    setErr('');
    const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], base64: true, quality: 0.6 };
    const r = camera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    const a = r.assets?.[0];
    if (r.canceled || !a?.base64) return;
    setBusy(true);
    try {
      const x = await scanLabel(a.base64, a.mimeType ?? 'image/jpeg');
      const v = (n?: number) => (n ? String(n) : '');
      setF((o) => ({ ...o, name: x.name || o.name, brand: x.brand || o.brand, kcal: v(x.kcal_100g), protein: v(x.protein_100g), carbs: v(x.carbs_100g), fat: v(x.fat_100g), sugar: v(x.sugar_100g), fiber: v(x.fiber_100g), satfat: v(x.satfat_100g), salt: v(x.salt_100g), serving: v(x.serving_g) || o.serving }));
      setScanned(true);
    } catch (e) { setErr((e as { status?: number }).status === 503 ? tr('add.aiNotConfigured') : errMsg(e)); } finally { setBusy(false); }
  };
  const save = async () => {
    setBusy(true); setErr('');
    try {
      const food: Food = {
        name: f.name.trim(), brand: f.brand.trim(), kcal_100g: num(f.kcal), protein_100g: num(f.protein), carbs_100g: num(f.carbs), fat_100g: num(f.fat),
        sugar_100g: num(f.sugar), fiber_100g: num(f.fiber), satfat_100g: num(f.satfat), salt_100g: num(f.salt), serving_g: num(f.serving) || undefined, serving_label: f.label || undefined, source: 'custom',
      };
      const id = await ensureFood(food);
      if (!id) throw new Error(tr('add.saveFail'));
      pick({ ...food, id });
    } catch (e) { setErr(errMsg(e)); } finally { setBusy(false); }
  };
  const row = (a: [string, keyof typeof f, string?][]) => <View style={{ flexDirection: 'row', gap: 10 }}>{a.map(([l, k, u]) => <Field key={k} label={l} suffix={u} value={f[k]} onChangeText={s(k)} keyboardType="decimal-pad" />)}</View>;
  return (
    <>
      {ai ? (
        <>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button kind="soft" icon="scan-outline" title={tr('label.scan')} onPress={() => scan(true)} loading={busy} style={{ flex: 1 }} />
            <Button kind="soft" icon="images-outline" title={tr('add.library')} onPress={() => scan(false)} disabled={busy} style={{ flex: 1 }} />
          </View>
          {scanned ? <Sub>{tr('label.review')}</Sub> : null}
        </>
      ) : null}
      <Field label={tr('add.name')} value={f.name} onChangeText={s('name')} autoCapitalize="sentences" />
      <Field label={tr('add.brand')} value={f.brand} onChangeText={s('brand')} autoCapitalize="words" />
      <Sub>{tr('add.per100')}</Sub>
      {row([[tr('add.energy'), 'kcal', 'kcal'], [tr('common.protein'), 'protein', 'g']])}
      {row([[tr('common.carbs'), 'carbs', 'g'], [tr('common.fat'), 'fat', 'g']])}
      {row([[tr('add.sugar'), 'sugar', 'g'], [tr('add.fiber'), 'fiber', 'g']])}
      {row([[tr('add.satfat'), 'satfat', 'g'], [tr('add.salt'), 'salt', 'g']])}
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Field label={tr('add.servingSize')} suffix="g" value={f.serving} onChangeText={s('serving')} keyboardType="decimal-pad" />
        <Field label={tr('add.servingName')} value={f.label} onChangeText={s('label')} placeholder={tr('add.servingPh')} />
      </View>
      <ErrorText>{err}</ErrorText>
      <Button title={tr('add.saveChoose')} onPress={save} loading={busy} disabled={!f.name.trim() || !f.kcal} />
      <View style={{ height: space.md }} />
    </>
  );
}

function QuickTab({ meal, date }: TP) {
  const tr = useT();
  const router = useRouter();
  const [f, setF] = useState({ kcal: '', protein: '', carbs: '', fat: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (v: string) => setF((o) => ({ ...o, [k]: v }));
  const log = async () => {
    setBusy(true); setErr('');
    try {
      await addEntry({ date, meal, name: tr('add.quickName'), amount_g: 0, kcal: Math.round(num(f.kcal)), protein: num(f.protein), carbs: num(f.carbs), fat: num(f.fat) });
      router.dismissAll();
    } catch (e) { setErr(errMsg(e)); setBusy(false); }
  };
  return (
    <>
      <Sub>{tr('add.quickHint')}</Sub>
      <Field label={tr('add.quickKcal')} suffix="kcal" value={f.kcal} onChangeText={set('kcal')} keyboardType="decimal-pad" autoFocus />
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Field label={tr('common.protein')} suffix="g" value={f.protein} onChangeText={set('protein')} keyboardType="decimal-pad" />
        <Field label={tr('common.carbs')} suffix="g" value={f.carbs} onChangeText={set('carbs')} keyboardType="decimal-pad" />
        <Field label={tr('common.fat')} suffix="g" value={f.fat} onChangeText={set('fat')} keyboardType="decimal-pad" />
      </View>
      <ErrorText>{err}</ErrorText>
      <Button title={tr('add.quickLog', { n: Math.round(num(f.kcal)) })} onPress={log} loading={busy} disabled={num(f.kcal) <= 0} />
    </>
  );
}

function MealsSource({ meal, date }: TP) {
  const t = useTheme();
  const tr = useT();
  const router = useRouter();
  const { data, loading } = useLoad(savedMeals);
  const [sel, setSel] = useState<SavedMeal | null>(null);
  const [mult, setMult] = useState(1);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const kcal = (m: SavedMeal) => Math.round(m.items.reduce((a, i) => a + i.kcal, 0));
  const add = async () => {
    setBusy(true); setErr('');
    try { await logSavedMeal(sel!, mult, date, meal); router.dismissAll(); } catch (e) { setErr(errMsg(e)); setBusy(false); }
  };
  if (loading && !data) return <Spinner />;
  if (!data?.length) return <Empty icon="bookmark-outline" text={tr('add.mealsEmpty')} />;
  return (
    <>
      <Card>
        {data.map((m) => (
          <Row key={m.id} icon={sel?.id === m.id ? 'checkmark-circle' : 'bookmark-outline'} title={m.name} sub={tr('add.mealItems', { n: m.items.length, kcal: kcal(m) })} onPress={() => { setSel(m); setMult(1); }} />
        ))}
      </Card>
      {sel ? (
        <Card style={{ gap: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text style={{ color: t.text, fontWeight: '700' }}>{tr('add.portion')}</Text>
            <Stepper label={`${mult}x`} onMinus={() => setMult(Math.max(0.5, mult - 0.5))} onPlus={() => setMult(mult + 0.5)} />
          </View>
          <Sub>{tr('add.mealItems', { n: sel.items.length, kcal: Math.round(kcal(sel) * mult) })}</Sub>
          <ErrorText>{err}</ErrorText>
          <Button title={tr('add.logMeal', { meal: mealLabel(meal) })} onPress={add} loading={busy} />
        </Card>
      ) : null}
    </>
  );
}
