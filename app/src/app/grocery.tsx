import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useT } from '../i18n';
import { Button, Card, Empty, Field, Screen, Segmented, Spinner, Sub } from '../components/ui';
import { addGrocery, groceries } from '../lib/api';
import { myHousehold } from '../lib/household';
import { pb } from '../lib/pb';
import { useLoad } from '../lib/util';
import { useTheme } from '../theme';

export default function Grocery() {
  const t = useTheme();
  const tr = useT();
  const { data: all, loading, reload, setData } = useLoad(groceries);
  const { data: hh } = useLoad(() => myHousehold().catch(() => null));
  const [scope, setScope] = useState<'mine' | 'house'>('mine');
  const shared = scope === 'house' && !!hh;
  const data = all?.filter((x) => (shared ? x.household === hh!.id : !x.household)) ?? null;
  const [name, setName] = useState('');
  const toggle = async (id: string, checked: boolean) => {
    setData((d) => d!.map((x) => (x.id === id ? { ...x, checked: !checked } : x)));
    await pb.collection('grocery_items').update(id, { checked: !checked });
  };
  const add = async () => { await addGrocery([{ name: name.trim(), quantity: '' }], shared ? hh!.id : ''); setName(''); reload(); };
  const clear = async () => { await Promise.all((data ?? []).filter((x) => x.checked).map((x) => pb.collection('grocery_items').delete(x.id))); reload(); };
  const done = (data ?? []).filter((x) => x.checked).length;
  return (
    <Screen footer={done ? <Button kind="soft" icon="checkmark-done" title={tr('grocery.clear', { n: done })} onPress={clear} /> : undefined} bottomInset>
      {hh ? <Segmented value={scope} onChange={setScope} options={[{ key: 'mine', label: tr('grocery.mine') }, { key: 'house', label: hh.name }]} /> : null}
      <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-end' }}>
        <Field value={name} onChangeText={setName} placeholder={tr('grocery.add')} autoCapitalize="sentences" onSubmitEditing={add} />
        <Button title={tr('common.add')} onPress={add} disabled={!name.trim()} />
      </View>
      {loading && !data ? <Spinner /> : data?.length ? (
        <Card>
          {data.map((x) => (
            <Pressable key={x.id} onPress={() => toggle(x.id, x.checked)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11 }}>
              <Ionicons name={x.checked ? 'checkbox' : 'square-outline'} size={24} color={x.checked ? t.mint : t.sub} />
              <Text style={{ flex: 1, color: x.checked ? t.sub : t.text, fontSize: 16, textDecorationLine: x.checked ? 'line-through' : 'none' }}>{x.name}</Text>
              {x.quantity ? <Sub>{x.quantity}</Sub> : null}
            </Pressable>
          ))}
        </Card>
      ) : <Empty icon="cart-outline" text={tr('grocery.empty')} />}
    </Screen>
  );
}
