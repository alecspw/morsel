import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Image, View } from 'react-native';
import { useT } from '../../i18n';
import { Button, Card, ErrorText, Field, H, IconBtn, Screen, Sub } from '../../components/ui';
import { filePart, recipeImage, sumIngredients } from '../../lib/api';
import { errMsg, pb, uid } from '../../lib/pb';
import type { Recipe } from '../../lib/types';
import { num } from '../../lib/util';

type Ing = { name: string; g: string; kcal: string; p: string; c: string; f: string };
const blank = (): Ing => ({ name: '', g: '', kcal: '', p: '', c: '', f: '' });

export default function RecipeEdit() {
  const tr = useT();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const router = useRouter();
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [servings, setServings] = useState('2');
  const [prep, setPrep] = useState('20');
  const [tags, setTags] = useState('');
  const [ings, setIngs] = useState<Ing[]>([blank()]);
  const [steps, setSteps] = useState('');
  const [img, setImg] = useState<string | undefined>();
  const [newImg, setNewImg] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    if (!id) return;
    pb.collection('recipes').getOne<Recipe>(id).then((r) => {
      setName(r.name); setDesc(r.description ?? ''); setServings(String(r.servings)); setPrep(String(r.prep_min)); setTags((r.tags ?? []).join(', '));
      setIngs(r.ingredients.map((i) => ({ name: i.name, g: String(i.amount_g), kcal: String(i.kcal), p: String(i.protein), c: String(i.carbs), f: String(i.fat) })));
      setSteps((r.steps ?? []).join('\n')); setImg(recipeImage(r));
    });
  }, [id]);

  const upd = (i: number, k: keyof Ing, v: string) => setIngs((a) => a.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  const pickImg = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7, allowsEditing: true, aspect: [3, 2] });
    if (!r.canceled) { setImg(r.assets[0].uri); setNewImg(true); }
  };

  const save = async () => {
    setBusy(true); setErr('');
    try {
      const ingredients = ings.filter((i) => i.name.trim()).map((i) => ({ name: i.name.trim(), amount_g: num(i.g), kcal: num(i.kcal), protein: num(i.p), carbs: num(i.c), fat: num(i.f) }));
      const sv = Math.max(1, Math.round(num(servings)));
      const body = {
        name: name.trim(), description: desc.trim(), servings: sv, prep_min: num(prep), tags: tags.split(',').map((x) => x.trim().toLowerCase()).filter(Boolean),
        ingredients, steps: steps.split('\n').map((s) => s.trim()).filter(Boolean), ...sumIngredients(ingredients, sv), owner: uid(),
      };
      const { grams_serving: _g, ...rest } = body as typeof body & { grams_serving: number };
      let payload: object | FormData = rest;
      if (newImg && img) {
        const fd = new FormData();
        for (const [k, v] of Object.entries(rest)) fd.append(k, typeof v === 'object' ? JSON.stringify(v) : String(v));
        fd.append('image', await filePart(img), 'recipe.jpg');
        payload = fd;
      }
      const rec = id ? await pb.collection('recipes').update(id, payload) : await pb.collection('recipes').create(payload);
      router.replace({ pathname: '/recipe/[id]', params: { id: rec.id } });
    } catch (e) { setErr(errMsg(e)); setBusy(false); }
  };

  return (
    <Screen footer={<><ErrorText>{err}</ErrorText><Button title={id ? tr('recipeEdit.save') : tr('recipeEdit.create')} onPress={save} loading={busy} disabled={!name.trim() || !ings.some((i) => i.name.trim())} /></>}>
      {img ? <Image source={{ uri: img }} style={{ height: 180, borderRadius: 16 }} /> : null}
      <Button kind="soft" icon="image-outline" title={img ? tr('recipeEdit.changePhoto') : tr('recipeEdit.addPhoto')} onPress={pickImg} />
      <Field label={tr('recipeEdit.name')} value={name} onChangeText={setName} autoCapitalize="sentences" />
      <Field label={tr('recipeEdit.description')} value={desc} onChangeText={setDesc} multiline autoCapitalize="sentences" />
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Field label={tr('recipeEdit.servings')} value={servings} onChangeText={setServings} keyboardType="number-pad" />
        <Field label={tr('recipeEdit.prep')} suffix="min" value={prep} onChangeText={setPrep} keyboardType="number-pad" />
      </View>
      <Field label={tr('recipeEdit.tags')} value={tags} onChangeText={setTags} placeholder={tr('recipeEdit.tagsPh')} />
      <H>{tr('recipeEdit.ingredients')}</H>
      {ings.map((x, i) => (
        <Card key={i} style={{ gap: 8 }}>
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-end' }}>
            <Field label={tr('recipeEdit.ingredient')} value={x.name} onChangeText={(v) => upd(i, 'name', v)} autoCapitalize="sentences" />
            {ings.length > 1 ? <IconBtn icon="trash-outline" onPress={() => setIngs(ings.filter((_, j) => j !== i))} /> : null}
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Field label={tr('recipeEdit.grams')} value={x.g} onChangeText={(v) => upd(i, 'g', v)} keyboardType="decimal-pad" />
            <Field label={tr('common.kcal')} value={x.kcal} onChangeText={(v) => upd(i, 'kcal', v)} keyboardType="decimal-pad" />
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Field label={tr('common.protein')} value={x.p} onChangeText={(v) => upd(i, 'p', v)} keyboardType="decimal-pad" />
            <Field label={tr('common.carbs')} value={x.c} onChangeText={(v) => upd(i, 'c', v)} keyboardType="decimal-pad" />
            <Field label={tr('common.fat')} value={x.f} onChangeText={(v) => upd(i, 'f', v)} keyboardType="decimal-pad" />
          </View>
        </Card>
      ))}
      <Button kind="soft" icon="add" title={tr('recipeEdit.addIngredient')} onPress={() => setIngs([...ings, blank()])} />
      <Field label={tr('recipeEdit.method')} value={steps} onChangeText={setSteps} multiline autoCapitalize="sentences" style={{ minHeight: 120, textAlignVertical: 'top' }} />
      <Sub>{tr('recipeEdit.note')}</Sub>
    </Screen>
  );
}
