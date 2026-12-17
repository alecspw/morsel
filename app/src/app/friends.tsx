import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import { Share, Switch, Text, View } from 'react-native';
import { Button, Card, Divider, Empty, Field, H, Row, Screen, Spinner, Sub } from '../components/ui';
import { useT } from '../i18n';
import { acceptFriend, addFriend, friendCode, listFriends, removeFriend, shareWith, type Friend, type Share as ShareFlags } from '../lib/social';
import { errMsg } from '../lib/pb';
import { useSession } from '../lib/session';
import { confirm, notify, useLoad } from '../lib/util';
import { useTheme } from '../theme';

const KEYS = ['diary', 'weight', 'fasting', 'streak'] as const;

function Chip({ icon, text, color }: { icon: keyof typeof Ionicons.glyphMap; text: string; color: string }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: t.cardAlt, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 }}>
      <Ionicons name={icon} size={14} color={color} />
      <Text style={{ color: t.text, fontSize: 12.5, fontWeight: '600' }}>{text}</Text>
    </View>
  );
}

export default function Friends() {
  const t = useTheme();
  const tr = useT();
  const { user, refresh } = useSession();
  const { data, loading, reload } = useLoad(listFriends);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState('');
  const [, tick] = useState(0);
  const mine = friendCode(user);
  useEffect(() => { if (!mine) refresh().catch(() => {}); }, [mine, refresh]);
  useEffect(() => { const i = setInterval(() => tick((n) => n + 1), 60000); return () => clearInterval(i); }, []);

  const run = async (fn: () => Promise<unknown>, fail = tr('common.error')) => {
    try { await fn(); await reload(); } catch (e) { notify(fail, errMsg(e)); }
  };
  const add = async () => {
    setBusy(true);
    try { await addFriend(code); setCode(''); notify(tr('fr.sent')); await reload(); } catch (e) { notify(tr('fr.addFail'), errMsg(e)); } finally { setBusy(false); }
  };
  const toggle = (f: Friend, k: keyof ShareFlags, v: boolean) => {
    const s: ShareFlags = { diary: !!f.my_share?.diary, weight: !!f.my_share?.weight, fasting: !!f.my_share?.fasting, streak: !!f.my_share?.streak, [k]: v };
    return run(() => shareWith(f.id, s));
  };
  const copy = async () => { await Clipboard.setStringAsync(mine); notify(tr('fr.copied')); };
  const share = () => Share.share({ message: tr('fr.shareMsg', { code: mine }) }).catch(() => {});

  const incoming = (data ?? []).filter((f) => f.status !== 'accepted' && f.direction === 'incoming');
  const outgoing = (data ?? []).filter((f) => f.status !== 'accepted' && f.direction === 'outgoing');
  const friends = (data ?? []).filter((f) => f.status === 'accepted');

  const chips = (f: Friend) => {
    const s = f.summary ?? {};
    const out: { icon: keyof typeof Ionicons.glyphMap; text: string; color: string }[] = [];
    if (s.streak != null) out.push({ icon: 'flame', text: tr('fr.streak', { n: s.streak }), color: t.coral });
    if (s.today_kcal_pct != null) out.push({ icon: 'pie-chart', text: tr('fr.today', { n: Math.round(s.today_kcal_pct) }), color: t.mint });
    if (s.weight_change_30d != null) out.push({ icon: 'scale', text: tr('fr.weight', { n: (s.weight_change_30d > 0 ? '+' : '') + Math.round(s.weight_change_30d * 10) / 10 }), color: t.blue });
    if (s.active_fast) {
      const h = Math.max(0, Math.floor((Date.now() - new Date(s.active_fast.start).getTime()) / 3600000));
      out.push({ icon: 'timer', text: tr('fr.fasting', { h, goal: s.active_fast.target_hours }), color: t.violet });
    }
    return out;
  };

  return (
    <Screen>
      <Stack.Screen options={{ title: tr('screen.friends') }} />
      <Card style={{ gap: 10 }}>
        <H>{tr('fr.code')}</H>
        <Text selectable style={{ color: t.text, fontSize: 28, fontWeight: '800', letterSpacing: 3 }}>{mine || '…'}</Text>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Button kind="soft" icon="copy-outline" title={tr('fr.copy')} onPress={copy} disabled={!mine} style={{ flex: 1 }} />
          <Button kind="soft" icon="share-outline" title={tr('fr.share')} onPress={share} disabled={!mine} style={{ flex: 1 }} />
        </View>
      </Card>

      <Card style={{ gap: 10 }}>
        <H>{tr('fr.add')}</H>
        <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-end' }}>
          <Field value={code} onChangeText={setCode} placeholder={tr('fr.codePh')} autoCapitalize="characters" autoCorrect={false} onSubmitEditing={add} />
          <Button title={tr('fr.send')} onPress={add} loading={busy} disabled={!code.trim()} />
        </View>
      </Card>

      {incoming.length ? (
        <Card>
          <H>{tr('fr.requests')}</H>
          {incoming.map((f, i) => (
            <View key={f.id}>
              {i ? <Divider /> : null}
              <Row icon="person-add-outline" title={f.name} sub={tr('fr.incoming')} right={
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <Button kind="soft" title={tr('fr.decline')} onPress={() => run(() => removeFriend(f.id))} />
                  <Button title={tr('fr.accept')} onPress={() => run(() => acceptFriend(f.id))} />
                </View>} />
            </View>
          ))}
        </Card>
      ) : null}

      <H>{tr('fr.list')}</H>
      {loading && !data ? <Spinner /> : null}
      {data && !friends.length && !outgoing.length ? <Empty icon="people-outline" text={tr('fr.empty')} /> : null}
      {friends.map((f) => {
        const c = chips(f);
        return (
          <Card key={f.id} style={{ gap: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: t.blue, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ color: '#fff', fontWeight: '800', fontSize: 17 }}>{(f.name || '?')[0].toUpperCase()}</Text>
              </View>
              <Text style={{ color: t.text, fontWeight: '700', fontSize: 16, flex: 1 }}>{f.name}</Text>
              <Ionicons name={open === f.id ? 'chevron-up' : 'settings-outline'} size={20} color={t.sub} onPress={() => setOpen(open === f.id ? '' : f.id)} />
            </View>
            {c.length ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{c.map((x) => <Chip key={x.text} {...x} />)}</View> : <Sub>{tr('fr.noData')}</Sub>}
            {open === f.id ? (
              <View>
                <Divider />
                <Text style={{ color: t.sub, fontWeight: '600', fontSize: 13, marginTop: 10 }}>{tr('fr.sharing')}</Text>
                {KEYS.map((k) => (
                  <Row key={k} title={tr(`fr.s.${k}` as never)} right={<Switch value={!!f.my_share?.[k]} onValueChange={(v) => toggle(f, k, v)} trackColor={{ true: t.primary }} />} />
                ))}
                <Button kind="ghost" title={tr('fr.remove')} onPress={() => confirm(tr('fr.remove'), tr('fr.removeMsg'), () => run(() => removeFriend(f.id)), tr('fr.remove'))} />
              </View>
            ) : null}
          </Card>
        );
      })}
      {outgoing.map((f) => <Card key={f.id}><Row icon="time-outline" color={t.amber} title={f.name} sub={tr('fr.waiting')} right={<Button kind="ghost" title={tr('common.cancel')} onPress={() => run(() => removeFriend(f.id))} />} /></Card>)}
      <Sub>{tr('fr.privacy')}</Sub>
    </Screen>
  );
}
