import { Ionicons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { Button, Card, Chip, ChipRow, Empty, ErrorText, Field, Row, Screen, Segmented, Spinner, Sub } from '../components/ui';
import { addEntry, aiEstimate, ensureFood, favorites, lookupBarcode, recentFoods, searchFoods } from '../lib/api';
import { errMsg, health } from '../lib/pb';
import { MEALS, type Food, type Ingredient, type Meal } from '../lib/types';
import { num, todayKey, useLoad } from '../lib/util';
import { macroColor, space, useTheme } from '../theme';

type Tab = 'search' | 'scan' | 'ai' | 'custom';

export default function AddFood() {
  const p = useLocalSearchParams<{ meal?: Meal; date?: string }>();
  const [meal, setMeal] = useState<Meal>(p.meal ?? 'breakfast');
  const date = p.date || todayKey();
  const [tab, setTab] = useState<Tab>('search');
  return (
    <Screen>
      <ChipRow>{MEALS.map((m) => <Chip key={m.key} label={m.label} active={meal === m.key} onPress={() => setMeal(m.key)} />)}</ChipRow>
      <Segmented value={tab} onChange={setTab} options={[{ key: 'search', label: 'Search' }, { key: 'scan', label: 'Scan' }, { key: 'ai', label: 'AI' }, { key: 'custom', label: 'Custom' }]} />
      {tab === 'search' ? <SearchTab meal={meal} date={date} /> : null}
      {tab === 'scan' ? <ScanTab meal={meal} date={date} /> : null}
      {tab === 'ai' ? <AiTab meal={meal} date={date} /> : null}
      {tab === 'custom' ? <CustomTab meal={meal} date={date} /> : null}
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
  const pick = usePick(tp);
  const router = useRouter();
  const [q, setQ] = useState('');
  const [res, setRes] = useState<Food[] | null>(null);
  const [busy, setBusy] = useState(false);
  const seq = useRef(0);
  const [sub, setSub] = useState<'recent' | 'fav'>('recent');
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
      <Field value={q} onChangeText={setQ} placeholder="Search foods and brands" autoCorrect={false} returnKeyType="search" />
      {q.trim() ? (
        busy && !res ? <Spinner /> : res?.length ? <Card>{res.map((f, i) => <FoodRow key={(f.id ?? f.barcode ?? '') + i} f={f} onPress={() => pick(f)} />)}</Card>
          : <Empty icon="search-outline" text="Nothing found. Try another spelling or create a custom food." />
      ) : (
        <>
          <ChipRow><Chip label="Recent" active={sub === 'recent'} icon="time-outline" onPress={() => setSub('recent')} /><Chip label="Favorites" active={sub === 'fav'} icon="heart-outline" onPress={() => setSub('fav')} /></ChipRow>
          {sub === 'recent' ? (
            recent.data?.length ? <Card>{recent.data.map((f, i) => <FoodRow key={i} f={f} onPress={() => pick(f)} />)}</Card> : <Empty icon="time-outline" text="Foods you log will show up here." />
          ) : fav.data?.length ? (
            <Card>
              {fav.data.map((x) => x.expand?.food ? <FoodRow key={x.id} f={x.expand.food} onPress={() => pick(x.expand!.food!)} />
                : x.expand?.recipe ? <Row key={x.id} icon="restaurant-outline" title={x.expand.recipe.name} sub="Recipe" onPress={() => pickRecipe(x.expand!.recipe!.id)} /> : null)}
            </Card>
          ) : <Empty icon="heart-outline" text="Tap the heart on a food or recipe to keep it here." />}
        </>
      )}
      <Text style={{ color: t.sub, fontSize: 12 }}>Packaged-food results come from the Open Food Facts community database.</Text>
    </>
  );
}

function ScanTab(tp: TP) {
  const t = useTheme();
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
      if (f) pick(f); else setMsg(`No product found for ${c}. You can add it as a custom food.`);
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
          <Sub style={{ textAlign: 'center' }}>Allow camera access to scan product barcodes, or type the number below.</Sub>
          <Button title="Enable camera" kind="soft" onPress={ask} />
        </Card>
      )}
      <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-end' }}>
        <Field label="Barcode number" value={code} onChangeText={setCode} keyboardType="number-pad" />
        <Button title="Look up" onPress={() => find(code)} loading={busy} disabled={code.length < 6} />
      </View>
      {msg ? <ErrorText>{msg}</ErrorText> : null}
      {last.current && !busy ? <Button kind="ghost" title="Scan again" onPress={() => { last.current = ''; setMsg(''); }} /> : null}
    </>
  );
}

type Draft = { name: string; amount_g: string; kcal: string; protein: string; carbs: string; fat: string };
const toDraft = (i: Ingredient): Draft => ({ name: i.name, amount_g: String(i.amount_g), kcal: String(i.kcal), protein: String(i.protein), carbs: String(i.carbs), fat: String(i.fat) });

function AiTab({ meal, date }: TP) {
  const t = useTheme();
  const router = useRouter();
  const [ai, setAi] = useState<boolean | null>(null);
  const [text, setText] = useState('');
  const [img, setImg] = useState<{ uri: string; b64: string; mime: string } | null>(null);
  const [items, setItems] = useState<Draft[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => { health().then((h) => setAi(h.ai)).catch(() => setAi(false)); }, []);

  const snap = async (camera: boolean) => {
    const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], base64: true, quality: 0.5 };
    const r = camera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    const a = r.assets?.[0];
    if (!r.canceled && a?.base64) setImg({ uri: a.uri, b64: a.base64, mime: a.mimeType ?? 'image/jpeg' });
  };
  const run = async () => {
    setBusy(true); setErr('');
    try {
      const r = await aiEstimate(img ? { image_base64: img.b64, mime: img.mime, text: text || undefined } : { text });
      if (!r.length) setErr('Nothing recognised. Try describing the meal in more detail.');
      setItems(r.map(toDraft));
    } catch (e) {
      setErr((e as { status?: number }).status === 503 ? 'AI estimates are not configured on this server.' : errMsg(e));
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

  if (ai === false) return <Empty icon="sparkles-outline" text="AI meal estimates are not enabled on this server. The server admin can switch them on in its configuration." />;
  if (items) {
    return (
      <>
        <Sub>Review and correct the estimates before adding. They are approximate.</Sub>
        {items.map((d, i) => (
          <Card key={i} style={{ gap: 10 }}>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Field value={d.name} onChangeText={(v) => upd(i, 'name', v)} autoCapitalize="sentences" />
              <Pressable hitSlop={8} onPress={() => setItems(items.filter((_, j) => j !== i))} style={{ justifyContent: 'center' }}><Ionicons name="trash-outline" size={20} color={t.sub} /></Pressable>
            </View>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Field label="Grams" value={d.amount_g} onChangeText={(v) => upd(i, 'amount_g', v)} keyboardType="decimal-pad" />
              <Field label="kcal" value={d.kcal} onChangeText={(v) => upd(i, 'kcal', v)} keyboardType="decimal-pad" />
            </View>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Field label="Protein" value={d.protein} onChangeText={(v) => upd(i, 'protein', v)} keyboardType="decimal-pad" />
              <Field label="Carbs" value={d.carbs} onChangeText={(v) => upd(i, 'carbs', v)} keyboardType="decimal-pad" />
              <Field label="Fat" value={d.fat} onChangeText={(v) => upd(i, 'fat', v)} keyboardType="decimal-pad" />
            </View>
          </Card>
        ))}
        <ErrorText>{err}</ErrorText>
        <Button title={`Add ${items.length} item${items.length === 1 ? '' : 's'}`} onPress={addAll} loading={busy} disabled={!items.length} />
        <Button kind="ghost" title="Start over" onPress={() => setItems(null)} />
      </>
    );
  }
  return (
    <>
      <Field label="Describe your meal" value={text} onChangeText={setText} multiline placeholder="Two scrambled eggs, a slice of sourdough with butter and a small orange juice" autoCapitalize="sentences" style={{ minHeight: 90, textAlignVertical: 'top' }} />
      {img ? <Image source={{ uri: img.uri }} style={{ height: 180, borderRadius: 16 }} /> : null}
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Button kind="soft" icon="camera-outline" title="Photo" onPress={() => snap(true)} style={{ flex: 1 }} />
        <Button kind="soft" icon="images-outline" title="Library" onPress={() => snap(false)} style={{ flex: 1 }} />
      </View>
      <ErrorText>{err}</ErrorText>
      <Button icon="sparkles" title="Estimate" onPress={run} loading={busy} disabled={!text.trim() && !img} />
      <Sub>Photos and descriptions are sent to the AI provider your server admin configured.</Sub>
    </>
  );
}

function CustomTab(tp: TP) {
  const pick = usePick(tp);
  const [f, setF] = useState({ name: '', brand: '', kcal: '', protein: '', carbs: '', fat: '', sugar: '', fiber: '', satfat: '', salt: '', serving: '', label: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const s = (k: keyof typeof f) => (v: string) => setF((o) => ({ ...o, [k]: v }));
  const save = async () => {
    setBusy(true); setErr('');
    try {
      const food: Food = {
        name: f.name.trim(), brand: f.brand.trim(), kcal_100g: num(f.kcal), protein_100g: num(f.protein), carbs_100g: num(f.carbs), fat_100g: num(f.fat),
        sugar_100g: num(f.sugar), fiber_100g: num(f.fiber), satfat_100g: num(f.satfat), salt_100g: num(f.salt), serving_g: num(f.serving) || undefined, serving_label: f.label || undefined, source: 'custom',
      };
      const id = await ensureFood(food);
      if (!id) throw new Error('Could not save the food on the server');
      pick({ ...food, id });
    } catch (e) { setErr(errMsg(e)); } finally { setBusy(false); }
  };
  const row = (a: [string, keyof typeof f, string?][]) => <View style={{ flexDirection: 'row', gap: 10 }}>{a.map(([l, k, u]) => <Field key={k} label={l} suffix={u} value={f[k]} onChangeText={s(k)} keyboardType="decimal-pad" />)}</View>;
  return (
    <>
      <Field label="Name" value={f.name} onChangeText={s('name')} autoCapitalize="sentences" />
      <Field label="Brand (optional)" value={f.brand} onChangeText={s('brand')} autoCapitalize="words" />
      <Sub>Nutrition per 100 g</Sub>
      {row([['Energy', 'kcal', 'kcal'], ['Protein', 'protein', 'g']])}
      {row([['Carbs', 'carbs', 'g'], ['Fat', 'fat', 'g']])}
      {row([['Sugar', 'sugar', 'g'], ['Fiber', 'fiber', 'g']])}
      {row([['Sat. fat', 'satfat', 'g'], ['Salt', 'salt', 'g']])}
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Field label="Serving size" suffix="g" value={f.serving} onChangeText={s('serving')} keyboardType="decimal-pad" />
        <Field label="Serving name" value={f.label} onChangeText={s('label')} placeholder="1 slice" />
      </View>
      <ErrorText>{err}</ErrorText>
      <Button title="Save and choose amount" onPress={save} loading={busy} disabled={!f.name.trim() || !f.kcal} />
      <View style={{ height: space.md }} />
    </>
  );
}
