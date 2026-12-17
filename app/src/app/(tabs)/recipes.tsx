import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { Card, Chip, ChipRow, Empty, Field, IconBtn, Screen, Spinner, Sub, Title } from '../../components/ui';
import { useT } from '../../i18n';
import { useDietFilter } from '../../lib/diet';
import { favorites, recipeImage, recipesList } from '../../lib/api';
import { useLoad } from '../../lib/util';
import { useTheme } from '../../theme';

const KCAL = [0, 300, 500, 700] as const;

export default function Recipes() {
  const t = useTheme();
  const tr = useT();
  const router = useRouter();
  const { data, loading } = useLoad(async () => {
    const [recipes, favs] = await Promise.all([
      recipesList(),
      favorites().catch(() => []),
    ]);
    return { recipes, fav: new Set(favs.map((f) => f.recipe).filter(Boolean) as string[]) };
  });
  const [q, setQ] = useState('');
  const [tag, setTag] = useState('');
  const [max, setMax] = useState(0);
  const [onlyFav, setOnlyFav] = useState(false);
  const [fitsDiet, setFitsDiet] = useState(false);
  const diet = useDietFilter();

  const tags = useMemo(() => Array.from(new Set((data?.recipes ?? []).flatMap((r) => r.tags ?? []))).sort(), [data]);
  const list = (data?.recipes ?? []).filter((r) =>
    (!q || r.name.toLowerCase().includes(q.toLowerCase())) && (!tag || r.tags?.includes(tag)) && (!max || r.kcal_serving < max) && (!onlyFav || data!.fav.has(r.id)) && (!fitsDiet || diet.fits(r)));

  return (
    <Screen>
      <Title right={<><IconBtn icon="calendar-outline" label={tr('recipes.planner')} onPress={() => router.push('/planner')} /><IconBtn icon="add" color={t.primary} label={tr('recipes.new')} onPress={() => router.push('/recipe/edit')} /></>}>{tr('tab.recipes')}</Title>
      <Field value={q} onChangeText={setQ} placeholder={tr('recipes.search')} />
      <ChipRow>
        {diet.active ? <Chip label={tr('recipes.fitsDiet')} icon="leaf" active={fitsDiet} onPress={() => setFitsDiet(!fitsDiet)} color={t.mint} /> : null}
        <Chip label={tr('recipes.favorites')} icon="heart" active={onlyFav} onPress={() => setOnlyFav(!onlyFav)} color={t.red} />
        {KCAL.map((v) => <Chip key={v} label={v ? tr('recipes.ltKcal', { n: v }) : tr('recipes.anyKcal')} active={max === v} onPress={() => setMax(v)} color={t.mint} />)}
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
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Text style={{ flex: 1, color: t.text, fontSize: 17, fontWeight: '700' }}>{r.name}</Text>
                {r.household ? <View style={{ flexDirection: 'row', gap: 4, alignItems: 'center', backgroundColor: t.violet + '22', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 }}><Ionicons name="people" size={12} color={t.violet} /><Text style={{ color: t.violet, fontSize: 11, fontWeight: '700' }}>{tr('recipes.household')}</Text></View> : null}
                {data!.fav.has(r.id) ? <Ionicons name="heart" size={18} color={t.red} /> : null}
              </View>
              <Sub>{Math.round(r.kcal_serving)} kcal  ·  P {Math.round(r.protein_serving)}  C {Math.round(r.carbs_serving)}  F {Math.round(r.fat_serving)}  ·  {tr('common.minShort', { n: r.prep_min })}</Sub>
            </View>
          </Card>
        );
      }) : <Empty icon="restaurant-outline" text={tr('recipes.noMatch')} />}
    </Screen>
  );
}
