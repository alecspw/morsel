import { Ionicons } from '@expo/vector-icons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Image, ScrollView, Text, View } from 'react-native';
import { loc, useT } from '../../i18n';
import { addToPlan } from '../../lib/planner';
import { addDays, parseKey, recipePortion } from '../../lib/nutrition';
import { Button, Card, Chip, ChipRow, H, IconBtn, Menu, Row, Screen, Spinner, Sub } from '../../components/ui';
import { addEntry, addGrocery, addRecipePhoto, isFavorite, photoUrl, recipeImage, recipePhotos, toggleFavorite } from '../../lib/api';
import { canUseCamera, pickPhoto } from '../../lib/photo';
import { errMsg, pb, uid } from '../../lib/pb';
import { MEALS, mealLabel, type Meal, type Recipe } from '../../lib/types';
import { confirm, notify, todayKey, useLoad } from '../../lib/util';
import { macroColor, useTheme } from '../../theme';

const fmt = (n: number) => (Math.round(n * 10) / 10).toString();

export default function RecipeDetail() {
  const t = useTheme();
  const tr = useT();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: r } = useLoad(() => pb.collection('recipes').getOne<Recipe>(id), [id]);
  const [portions, setPortions] = useState(1);
  const [meal, setMeal] = useState<Meal>('lunch');
  const [fav, setFav] = useState(false);
  const [planDay, setPlanDay] = useState(0);
  const { data: photos, reload: reloadPhotos } = useLoad(() => recipePhotos(id), [id]);
  const [addMenu, setAddMenu] = useState(false);
  useEffect(() => { isFavorite('recipe', id).then(setFav).catch(() => {}); }, [id]);
  if (!r) return <Spinner />;

  const own = r.owner === uid();
  const scale = portions / (r.servings || 1);
  const grams = Math.round(r.ingredients.reduce((a, i) => a + i.amount_g, 0) * scale);
  const img = recipeImage(r);

  const toDiary = async () => {
    await addEntry({ date: todayKey(), meal, recipe: r.id, name: r.name, ...recipePortion(r, portions) });
    router.dismissAll();
  };
  const toGrocery = async () => {
    await addGrocery(r.ingredients.map((i) => ({ name: i.name, quantity: `${Math.round(i.amount_g * scale)} g`, recipe: r.id })));
    notify(tr('recipe.addedGrocery'), tr('recipe.nIngredients', { n: r.ingredients.length }));
  };
  const toPlan = async () => { await addToPlan(addDays(todayKey(), planDay), meal, r.id, portions); notify(tr('recipe.planned')); };
  const addPhoto = async (src: 'library' | 'camera') => {
    try { const uri = await pickPhoto(src); if (uri) { await addRecipePhoto(r.id, uri); reloadPhotos(); } } catch (e) { notify(errMsg(e)); }
  };
  const del = () => confirm(tr('recipe.deleteTitle'), r.name, async () => { await pb.collection('recipes').delete(r.id); router.back(); });

  return (
    <Screen>
      <Stack.Screen options={{ title: '', headerRight: () => (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <IconBtn icon={fav ? 'heart' : 'heart-outline'} color={fav ? t.red : t.text} label={tr('recipe.favorite')} onPress={async () => setFav(await toggleFavorite('recipe', r.id))} />
          {own ? <IconBtn icon="create-outline" label={tr('recipe.edit')} onPress={() => router.push({ pathname: '/recipe/edit', params: { id: r.id } })} /> : null}
          {own ? <IconBtn icon="trash-outline" label={tr('recipe.delete')} onPress={del} /> : null}
        </View>) }} />
      {img ? <Image source={{ uri: img }} style={{ height: 220, borderRadius: 20 }} /> : null}
      <Text style={{ fontSize: 28, fontWeight: '800', color: t.text }}>{r.name}</Text>
      {r.description ? <Text style={{ color: t.sub, fontSize: 15, lineHeight: 22 }}>{r.description}</Text> : null}
      <ChipRow>{[tr('common.minShort', { n: r.prep_min }), ...(r.tags ?? [])].map((x) => <Chip key={x} label={x} onPress={() => {}} />)}</ChipRow>

      <Card>
        <View style={{ flexDirection: 'row', justifyContent: 'space-around' }}>
          <Big v={Math.round(r.kcal_serving * portions)} l={tr('recipe.kcal')} c={t.coral} />
          <Big v={fmt(r.protein_serving * portions)} l={tr('recipe.protein')} c={macroColor.protein} />
          <Big v={fmt(r.carbs_serving * portions)} l={tr('recipe.carbs')} c={macroColor.carbs} />
          <Big v={fmt(r.fat_serving * portions)} l={tr('recipe.fat')} c={macroColor.fat} />
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 16 }}>
          <Text style={{ color: t.text, fontWeight: '700' }}>{tr('recipe.servings')}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <IconBtn icon="remove" onPress={() => setPortions(Math.max(0.5, portions - 0.5))} />
            <Text style={{ color: t.text, fontSize: 20, fontWeight: '800', minWidth: 36, textAlign: 'center' }}>{portions}</Text>
            <IconBtn icon="add" onPress={() => setPortions(portions + 0.5)} />
          </View>
        </View>
      </Card>

      <Card>
        <H>{tr('recipe.ingredients')}</H>
        {r.ingredients.map((i, k) => <Row key={k} title={i.name} sub={tr('diary.kcalN', { n: Math.round(i.kcal * scale) })} right={<Text style={{ color: t.text, fontWeight: '600' }}>{Math.round(i.amount_g * scale)} g</Text>} />)}
        <Button kind="soft" icon="cart-outline" title={tr('recipe.addGrocery')} onPress={toGrocery} style={{ marginTop: 8 }} />
      </Card>

      {r.steps?.length ? (
        <Card>
          <H>{tr('recipe.method')}</H>
          {r.steps.map((s, k) => (
            <View key={k} style={{ flexDirection: 'row', gap: 12, marginBottom: 12 }}>
              <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: t.coral, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: '#fff', fontWeight: '700' }}>{k + 1}</Text></View>
              <Text style={{ flex: 1, color: t.text, fontSize: 15, lineHeight: 22 }}>{s}</Text>
            </View>
          ))}
        </Card>
      ) : null}

      {photos ? (
        <Card>
          <H right={<Button kind="soft" icon="camera-outline" title={tr('recipe.addYourPhoto')} onPress={() => (canUseCamera ? setAddMenu(true) : addPhoto('library'))} style={{ paddingVertical: 8 }} />}>{tr('recipe.community')}</H>
          {photos.length ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
              {photos.map((p) => <Image key={p.id} source={{ uri: photoUrl(p, '200x200') }} style={{ width: 120, height: 120, borderRadius: 14 }} />)}
            </ScrollView>
          ) : <Sub>{tr('recipe.noPhotos')}</Sub>}
        </Card>
      ) : null}
      <Menu visible={addMenu} onClose={() => setAddMenu(false)} items={[
        { label: tr('photo.camera'), icon: 'camera-outline', onPress: () => addPhoto('camera') },
        { label: tr('photo.library'), icon: 'image-outline', onPress: () => addPhoto('library') },
      ]} />

      <Card>
        <H>{tr(portions === 1 ? 'recipe.logOne' : 'recipe.logMany', { n: portions })}</H>
        <ChipRow>{MEALS.map((m) => <Chip key={m.key} label={mealLabel(m.key)} active={meal === m.key} onPress={() => setMeal(m.key)} />)}</ChipRow>
        <Button title={tr('recipe.toDiary')} icon="add-circle-outline" onPress={toDiary} style={{ marginTop: 12 }} />
        <H>{tr('recipe.planDay')}</H>
        <ChipRow>{Array.from({ length: 7 }, (_, i) => <Chip key={i} label={i === 0 ? tr('common.today') : parseKey(addDays(todayKey(), i)).toLocaleDateString(loc(), { weekday: 'short' })} active={planDay === i} onPress={() => setPlanDay(i)} color={t.violet} />)}</ChipRow>
        <Button kind="soft" title={tr('recipe.toPlan')} icon="calendar-outline" onPress={toPlan} style={{ marginTop: 12 }} />
      </Card>
    </Screen>
  );
}

function Big({ v, l, c }: { v: string | number; l: string; c: string }) {
  const t = useTheme();
  return <View style={{ alignItems: 'center' }}><Text style={{ fontSize: 22, fontWeight: '800', color: c }}>{v}</Text><Sub>{l}</Sub></View>;
}
