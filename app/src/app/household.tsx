import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { Share, Text, View } from 'react-native';
import { Button, Card, Divider, ErrorText, Field, H, Row, Screen, Spinner, Sub } from '../components/ui';
import { useT } from '../i18n';
import { createHousehold, joinHousehold, leaveHousehold, myHousehold, rotateCode } from '../lib/household';
import { errMsg, uid } from '../lib/pb';
import { confirm, notify, useLoad } from '../lib/util';
import { useTheme } from '../theme';

export default function HouseholdScreen() {
  const t = useTheme();
  const tr = useT();
  const { data: hh, loading, reload, setData } = useLoad(myHousehold);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [open, setOpen] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const run = async (f: () => Promise<unknown>) => {
    setBusy(true); setErr('');
    try { await f(); await reload(); } catch (e) { setErr((e as { status?: number }).status === 404 ? tr('household.badCode') : errMsg(e)); } finally { setBusy(false); }
  };
  if (loading && hh === null) return <Spinner />;

  if (!hh) {
    return (
      <Screen>
        <Sub>{tr('household.intro')}</Sub>
        <Card style={{ gap: 12 }}>
          <H>{tr('household.create')}</H>
          <Field label={tr('household.name')} value={name} onChangeText={setName} autoCapitalize="sentences" />
          <Button title={tr('household.createBtn')} disabled={!name.trim()} loading={busy} onPress={() => run(async () => { await createHousehold(name.trim()); setName(''); })} />
        </Card>
        <Card style={{ gap: 12 }}>
          <H>{tr('household.join')}</H>
          <Field label={tr('household.code')} value={code} onChangeText={(v) => setCode(v.toUpperCase())} autoCapitalize="characters" />
          <Button kind="soft" title={tr('household.joinBtn')} disabled={!code.trim()} loading={busy} onPress={() => run(async () => { await joinHousehold(code); setCode(''); })} />
        </Card>
        <ErrorText>{err}</ErrorText>
      </Screen>
    );
  }

  const isOwner = hh.owner === uid();
  const members: { id: string; name?: string; email?: string }[] = hh.expand?.members ?? hh.members.map((id) => ({ id }));
  const share = () => Share.share({ message: tr('household.shareMsg', { name: hh.name, code: hh.invite_code }) }).catch(() => {});
  const copy = async () => { await Clipboard.setStringAsync(hh.invite_code); notify(tr('household.copied')); };
  return (
    <Screen>
      <Card style={{ gap: 6 }}>
        <Text style={{ color: t.text, fontSize: 24, fontWeight: '800' }}>{hh.name}</Text>
        <Sub>{tr('household.members', { n: hh.members.length })}</Sub>
      </Card>
      <Card style={{ gap: 8 }}>
        <H>{tr('household.invite')}</H>
        <Text selectable style={{ color: t.primary, fontSize: 32, fontWeight: '800', letterSpacing: 4, textAlign: 'center', paddingVertical: 8 }}>{hh.invite_code}</Text>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Button kind="soft" icon="copy-outline" title={tr('household.copy')} onPress={copy} style={{ flex: 1 }} />
          <Button icon="share-outline" title={tr('household.share')} onPress={share} style={{ flex: 1 }} />
        </View>
        {isOwner ? <Button kind="ghost" icon="refresh" title={tr('household.rotate')} loading={busy} onPress={() => confirm(tr('household.rotate'), tr('household.rotateMsg'), () => run(async () => setData(await rotateCode(hh.id))), tr('household.rotate'))} /> : null}
      </Card>
      <Card>
        <Row icon="people-outline" title={tr('household.membersTitle')} sub={tr('household.members', { n: members.length })} onPress={() => setOpen(!open)} right={<Text style={{ color: t.sub, fontSize: 18 }}>{open ? '–' : '+'}</Text>} />
        {open ? members.map((m) => (
          <View key={m.id}>
            <Divider />
            <Row icon={m.id === hh.owner ? 'star-outline' : 'person-outline'} title={m.name || m.email || m.id.slice(0, 6)} sub={m.id === hh.owner ? tr('household.owner') : m.id === uid() ? tr('household.you') : undefined} />
          </View>
        )) : null}
      </Card>
      <ErrorText>{err}</ErrorText>
      <Button kind="soft" icon="exit-outline" title={tr('household.leave')} loading={busy} onPress={() => confirm(tr('household.leave'), tr('household.leaveMsg'), () => run(async () => { await leaveHousehold(hh.id); setData(null); }), tr('household.leave'))} />
    </Screen>
  );
}
