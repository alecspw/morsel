import { Fragment } from 'react';
import { Card, Divider, Empty, IconBtn, Row, Screen, Spinner } from '../components/ui';
import { useT } from '../i18n';
import { savedMeals } from '../lib/diary';
import { pb } from '../lib/pb';
import { confirm, useLoad } from '../lib/util';

export default function SavedMeals() {
  const tr = useT();
  const { data, loading, reload } = useLoad(savedMeals);
  const del = (id: string, name: string) => confirm(tr('meals.deleteTitle'), name, async () => { await pb.collection('meals').delete(id); reload(); });
  return (
    <Screen>
      {loading && !data ? <Spinner /> : data?.length ? (
        <Card>
          {data.map((m, i) => (
            <Fragment key={m.id}>
              {i ? <Divider /> : null}
              <Row icon="bookmark-outline" title={m.name} sub={tr('add.mealItems', { n: m.items.length, kcal: Math.round(m.items.reduce((a, x) => a + x.kcal, 0)) })} right={<IconBtn icon="trash-outline" label={tr('common.delete')} onPress={() => del(m.id, m.name)} />} />
            </Fragment>
          ))}
        </Card>
      ) : <Empty icon="bookmark-outline" text={tr('meals.empty')} />}
    </Screen>
  );
}
