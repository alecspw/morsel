import { Ionicons } from '@expo/vector-icons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { Button, Card, Chip, ChipRow, H, IconBtn, Row, Screen, Spinner, Sub } from '../../components/ui';
import { addEntry, addGrocery, isFavorite, recipeImage, toggleFavorite } from '../../lib/api';
import { pb, uid } from '../../lib/pb';
import { MEALS, type Meal, type Recipe } from '../../lib/types';
import { confirm, notify, todayKey, useLoad } from '../../lib/util';
import { macroColor, useTheme } from '../../theme';

const fmt = (n: number) => (Math.round(n * 10) / 10).toString();

export default function RecipeDetail() {
  const t = useTheme();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: r } = useLoad(() => pb.collection('recipes').getOne<Recipe>(id), [id]);
  const [portions, setPortions] = useState(1);
  const [meal, setMeal] = useState<Meal>('lunch');
  const [fav, setFav] = useState(false);
  useEffect(() => { isFavorite('recipe', id).then(setFav).catch(() => {}); }, [id]);
  if (!r) return <Spinner />;

  const own = r.owner === uid();
  const scale = portions / (r.servings || 1);
  const grams = Math.round(r.ingredients.reduce((a, i) => a + i.amount_g, 0) * scale);
  const img = recipeImage(r);

  const toDiary = async () => {
    await addEntry({ date: todayKey(), meal, recipe: r.id, name: r.name, amount_g: grams, kcal: Math.round(r.kcal_serving * portions), protein: +(r.protein_serving * portions).toFixed(1), carbs: +(r.carbs_serving * portions).toFixed(1), fat: +(r.fat_serving * portions).toFixed(1) });
    router.dismissAll();
  };
  const toGrocery = async () => {
    await addGrocery(r.ingredients.map((i) => ({ name: i.name, quantity: `${Math.round(i.amount_g * scale)} g`, recipe: r.id })));
    notify('Added to grocery list', `${r.ingredients.length} ingredients`);
  };
  const del = () => confirm('Delete recipe', r.name, async () => { await pb.collection('recipes').delete(r.id); router.back(); });

  return (
    <Screen>
      <Stack.Screen options={{ title: '', headerRight: () => (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <IconBtn icon={fav ? 'heart' : 'heart-outline'} color={fav ? t.red : t.text} label="Favorite" onPress={async () => setFav(await toggleFavorite('recipe', r.id))} />
          {own ? <IconBtn icon="create-outline" label="Edit" onPress={() => router.push({ pathname: '/recipe/edit', params: { id: r.id } })} /> : null}
          {own ? <IconBtn icon="trash-outline" label="Delete" onPress={del} /> : null}
        </View>) }} />
      {img ? <Image source={{ uri: img }} style={{ height: 220, borderRadius: 20 }} /> : null}
      <Text style={{ fontSize: 28, fontWeight: '800', color: t.text }}>{r.name}</Text>
      {r.description ? <Text style={{ color: t.sub, fontSize: 15, lineHeight: 22 }}>{r.description}</Text> : null}
      <ChipRow>{[`${r.prep_min} min`, ...(r.tags ?? [])].map((x) => <Chip key={x} label={x} onPress={() => {}} />)}</ChipRow>

      <Card>
        <View style={{ flexDirection: 'row', justifyContent: 'space-around' }}>
          <Big v={Math.round(r.kcal_serving * portions)} l="kcal" c={t.coral} />
          <Big v={fmt(r.protein_serving * portions)} l="protein" c={macroColor.protein} />
          <Big v={fmt(r.carbs_serving * portions)} l="carbs" c={macroColor.carbs} />
          <Big v={fmt(r.fat_serving * portions)} l="fat" c={macroColor.fat} />
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 16 }}>
          <Text style={{ color: t.text, fontWeight: '700' }}>Servings</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <IconBtn icon="remove" onPress={() => setPortions(Math.max(0.5, portions - 0.5))} />
            <Text style={{ color: t.text, fontSize: 20, fontWeight: '800', minWidth: 36, textAlign: 'center' }}>{portions}</Text>
            <IconBtn icon="add" onPress={() => setPortions(portions + 0.5)} />
          </View>
        </View>
      </Card>

      <Card>
        <H>Ingredients</H>
        {r.ingredients.map((i, k) => <Row key={k} title={i.name} sub={`${Math.round(i.kcal * scale)} kcal`} right={<Text style={{ color: t.text, fontWeight: '600' }}>{Math.round(i.amount_g * scale)} g</Text>} />)}
        <Button kind="soft" icon="cart-outline" title="Add to grocery list" onPress={toGrocery} style={{ marginTop: 8 }} />
      </Card>

      {r.steps?.length ? (
        <Card>
          <H>Method</H>
          {r.steps.map((s, k) => (
            <View key={k} style={{ flexDirection: 'row', gap: 12, marginBottom: 12 }}>
              <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: t.coral, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: '#fff', fontWeight: '700' }}>{k + 1}</Text></View>
              <Text style={{ flex: 1, color: t.text, fontSize: 15, lineHeight: 22 }}>{s}</Text>
            </View>
          ))}
        </Card>
      ) : null}

      <Card>
        <H>Log {portions} serving{portions === 1 ? '' : 's'}</H>
        <ChipRow>{MEALS.map((m) => <Chip key={m.key} label={m.label} active={meal === m.key} onPress={() => setMeal(m.key)} />)}</ChipRow>
        <Button title="Add to today's diary" icon="add-circle-outline" onPress={toDiary} style={{ marginTop: 12 }} />
      </Card>
    </Screen>
  );
}

function Big({ v, l, c }: { v: string | number; l: string; c: string }) {
  const t = useTheme();
  return <View style={{ alignItems: 'center' }}><Text style={{ fontSize: 22, fontWeight: '800', color: c }}>{v}</Text><Sub>{l}</Sub></View>;
}
