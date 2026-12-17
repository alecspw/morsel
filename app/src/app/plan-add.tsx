import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Card, Divider, Empty, Field, Row, Screen, Spinner } from '../components/ui';
import { useT } from '../i18n';
import { recipesList, recipeThumb } from '../lib/api';
import { addToPlan } from '../lib/planner';
import { errMsg } from '../lib/pb';
import type { Meal } from '../lib/types';
import { notify, todayKey, useLoad } from '../lib/util';
import { Fragment } from 'react';
import { Image } from 'react-native';

export default function PlanAdd() {
  const tr = useT();
  const router = useRouter();
  const p = useLocalSearchParams<{ date?: string; meal?: Meal }>();
  const { data, loading } = useLoad(recipesList);
  const [q, setQ] = useState('');
  const list = (data ?? []).filter((r) => !q || r.name.toLowerCase().includes(q.toLowerCase()));
  const pick = async (id: string) => {
    try { await addToPlan(p.date || todayKey(), p.meal ?? 'dinner', id, 1); router.back(); } catch (e) { notify(errMsg(e)); }
  };
  return (
    <Screen>
      <Field value={q} onChangeText={setQ} placeholder={tr('planner.search')} />
      {loading && !data ? <Spinner /> : list.length ? (
        <Card>
          {list.map((r, i) => (
            <Fragment key={r.id}>
              {i ? <Divider /> : null}
              <Row icon={recipeThumb(r) ? undefined : 'restaurant-outline'} left={recipeThumb(r) ? <Image source={{ uri: recipeThumb(r) }} style={{ width: 36, height: 36, borderRadius: 12 }} /> : undefined} title={r.name} sub={tr('planner.kcalServ', { n: Math.round(r.kcal_serving) })} onPress={() => pick(r.id)} />
            </Fragment>
          ))}
        </Card>
      ) : <Empty icon="restaurant-outline" text={tr('planner.noRecipes')} />}
    </Screen>
  );
}
