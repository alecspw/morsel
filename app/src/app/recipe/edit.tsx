import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Image, Switch, View } from 'react-native';
import { useT } from '../../i18n';
import { Button, Card, ErrorText, Field, H, IconBtn, Menu, Row, Screen, Sub } from '../../components/ui';
import { filePart, recipeImage, sumIngredients } from '../../lib/api';
import { myHousehold } from '../../lib/household';
import { canUseCamera, pickPhoto } from '../../lib/photo';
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
  const [photoMenu, setPhotoMenu] = useState(false);
  const [micro, setMicro] = useState({ sugar: '', fiber: '', satfat: '', salt: '' });
  const [share, setShare] = useState(false);
  const [hhId, setHhId] = useState('');
  const [removed, setRemoved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => { myHousehold().then((h) => { if (h) setHhId(h.id); }).catch(() => {}); }, []);
  useEffect(() => {
    if (!id) return;
    pb.collection('recipes').getOne<Recipe>(id).then((r) => {
      setName(r.name); setDesc(r.description ?? ''); setServings(String(r.servings)); setPrep(String(r.prep_min)); setTags((r.tags ?? []).join(', '));
      setIngs(r.ingredients.map((i) => ({ name: i.name, g: String(i.amount_g), kcal: String(i.kcal), p: String(i.protein), c: String(i.carbs), f: String(i.fat) })));
      setSteps((r.steps ?? []).join('\n')); setImg(recipeImage(r)); setShare(!!r.household);
      const m = (v?: number) => (v ? String(v) : '');
      setMicro({ sugar: m(r.sugar_serving), fiber: m(r.fiber_serving), satfat: m(r.satfat_serving), salt: m(r.salt_serving) });
    });
  }, [id]);

  const upd = (i: number, k: keyof Ing, v: string) => setIngs((a) => a.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  const pickImg = async (src: 'library' | 'camera') => {
    const uri = await pickPhoto(src);
    if (uri) { setImg(uri); setNewImg(true); }
  };
  const removeImg = () => { setImg(undefined); setNewImg(false); setRemoved(true); };

  const save = async () => {
    setBusy(true); setErr('');
    try {
      const ingredients = ings.filter((i) => i.name.trim()).map((i) => ({ name: i.name.trim(), amount_g: num(i.g), kcal: num(i.kcal), protein: num(i.p), carbs: num(i.c), fat: num(i.f) }));
      const sv = Math.max(1, Math.round(num(servings)));
      const body = {
        name: name.trim(), description: desc.trim(), servings: sv, prep_min: num(prep), tags: tags.split(',').map((x) => x.trim().toLowerCase()).filter(Boolean),
        ingredients, steps: steps.split('\n').map((s) => s.trim()).filter(Boolean), ...sumIngredients(ingredients, sv), owner: uid(),
        sugar_serving: num(micro.sugar), fiber_serving: num(micro.fiber), satfat_serving: num(micro.satfat), salt_serving: num(micro.salt),
        household: share ? hhId : '', ...(removed && !newImg ? { image: '' } : {}),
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
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Button kind="soft" icon="image-outline" title={img ? tr('recipeEdit.changePhoto') : tr('recipeEdit.addPhoto')} onPress={() => (canUseCamera ? setPhotoMenu(true) : pickImg('library'))} style={{ flex: 1 }} />
        {img ? <Button kind="soft" icon="trash-outline" title={tr('recipeEdit.removePhoto')} onPress={removeImg} /> : null}
      </View>
      <Menu visible={photoMenu} onClose={() => setPhotoMenu(false)} items={[
        { label: tr('photo.camera'), icon: 'camera-outline', onPress: () => pickImg('camera') },
        { label: tr('photo.library'), icon: 'image-outline', onPress: () => pickImg('library') },
      ]} />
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
      <H>{tr('recipeEdit.micros')}</H>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Field label={tr('nutrients.sugar')} suffix="g" value={micro.sugar} onChangeText={(v) => setMicro({ ...micro, sugar: v })} keyboardType="decimal-pad" />
        <Field label={tr('nutrients.fiber')} suffix="g" value={micro.fiber} onChangeText={(v) => setMicro({ ...micro, fiber: v })} keyboardType="decimal-pad" />
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Field label={tr('nutrients.satfat')} suffix="g" value={micro.satfat} onChangeText={(v) => setMicro({ ...micro, satfat: v })} keyboardType="decimal-pad" />
        <Field label={tr('nutrients.salt')} suffix="g" value={micro.salt} onChangeText={(v) => setMicro({ ...micro, salt: v })} keyboardType="decimal-pad" />
      </View>
      {hhId ? <Card><Row icon="people-outline" title={tr('recipeEdit.share')} sub={tr('recipeEdit.shareSub')} right={<Switch value={share} onValueChange={setShare} />} /></Card> : null}
      <Field label={tr('recipeEdit.method')} value={steps} onChangeText={setSteps} multiline autoCapitalize="sentences" style={{ minHeight: 120, textAlignVertical: 'top' }} />
      <Sub>{tr('recipeEdit.note')}</Sub>
    </Screen>
  );
}
