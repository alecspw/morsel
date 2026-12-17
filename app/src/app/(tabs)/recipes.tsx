import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { Card, Chip, ChipRow, Empty, Field, IconBtn, Screen, Spinner, Sub, Title } from '../../components/ui';
import { favorites, recipeImage } from '../../lib/api';
import { pb, uid } from '../../lib/pb';
import type { Recipe } from '../../lib/types';
import { useLoad } from '../../lib/util';
import { useTheme } from '../../theme';

const KCAL = [['Any', 0], ['< 300', 300], ['< 500', 500], ['< 700', 700]] as const;

export default function Recipes() {
  const t = useTheme();
  const router = useRouter();
  const { data, loading } = useLoad(async () => {
    const [recipes, favs] = await Promise.all([
      pb.collection('recipes').getFullList<Recipe>({ filter: pb.filter('owner = "" || owner = {:u}', { u: uid() }), sort: '-created' }),
      favorites().catch(() => []),
    ]);
    return { recipes, fav: new Set(favs.map((f) => f.recipe).filter(Boolean) as string[]) };
  });
  const [q, setQ] = useState('');
  const [tag, setTag] = useState('');
  const [max, setMax] = useState(0);
  const [onlyFav, setOnlyFav] = useState(false);

  const tags = useMemo(() => Array.from(new Set((data?.recipes ?? []).flatMap((r) => r.tags ?? []))).sort(), [data]);
  const list = (data?.recipes ?? []).filter((r) =>
    (!q || r.name.toLowerCase().includes(q.toLowerCase())) && (!tag || r.tags?.includes(tag)) && (!max || r.kcal_serving < max) && (!onlyFav || data!.fav.has(r.id)));

  return (
    <Screen>
      <Title right={<IconBtn icon="add" color={t.primary} label="New recipe" onPress={() => router.push('/recipe/edit')} />}>Recipes</Title>
      <Field value={q} onChangeText={setQ} placeholder="Search recipes" />
      <ChipRow>
        <Chip label="Favorites" icon="heart" active={onlyFav} onPress={() => setOnlyFav(!onlyFav)} color={t.red} />
        {KCAL.map(([l, v]) => <Chip key={l} label={l === 'Any' ? 'Any kcal' : l + ' kcal'} active={max === v} onPress={() => setMax(v)} color={t.mint} />)}
      </ChipRow>
      {tags.length ? <ChipRow>{tags.map((x) => <Chip key={x} label={x} active={tag === x} onPress={() => setTag(tag === x ? '' : x)} color={t.violet} />)}</ChipRow> : null}
      {loading && !data ? <Spinner /> : list.length ? list.map((r) => {
        const img = recipeImage(r);
        return (
          <Card key={r.id} onPress={() => router.push({ pathname: '/recipe/[id]', params: { id: r.id } })} style={{ padding: 0, overflow: 'hidden' }}>
            {img ? <Image source={{ uri: img }} style={{ height: 150, width: '100%' }} /> : (
              <View style={{ height: 90, backgroundColor: t.coral + '22', alignItems: 'center', justifyContent: 'center' }}><Ionicons name="restaurant" size={34} color={t.coral} /></View>
            )}
            <View style={{ padding: 14, gap: 4 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Text style={{ flex: 1, color: t.text, fontSize: 17, fontWeight: '700' }}>{r.name}</Text>
                {data!.fav.has(r.id) ? <Ionicons name="heart" size={18} color={t.red} /> : null}
              </View>
              <Sub>{Math.round(r.kcal_serving)} kcal  ·  P {Math.round(r.protein_serving)}  C {Math.round(r.carbs_serving)}  F {Math.round(r.fat_serving)}  ·  {r.prep_min} min</Sub>
            </View>
          </Card>
        );
      }) : <Empty icon="restaurant-outline" text="No recipes match. Create your own with the plus button." />}
    </Screen>
  );
}
