import { Ionicons } from '@expo/vector-icons';
import { Stack } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Text, View } from 'react-native';
import { Badge } from '../components/Badge';
import { Button, Card, Empty, H, Screen, Spinner, Sub } from '../components/ui';
import { useT } from '../i18n';
import { challengeProgress, challengeText, claimChallenge, joinChallenge, listChallenges, myChallenges, type Challenge, type UserChallenge } from '../lib/social';
import { errMsg } from '../lib/pb';
import { notify, useLoad } from '../lib/util';
import { useTheme } from '../theme';

type Prog = { progress: number; target: number; done: boolean };

/** Small burst: scale-pop text plus dots flying out, using the core Animated API (works on web and Expo Go). */
function Celebrate({ text }: { text: string }) {
  const t = useTheme();
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.timing(v, { toValue: 1, duration: 900, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(); }, [v]);
  const colors = [t.coral, t.mint, t.amber, t.violet, t.blue, t.red];
  return (
    <View style={{ height: 64, alignItems: 'center', justifyContent: 'center' }}>
      {colors.map((c, i) => {
        const a = (Math.PI * 2 * i) / colors.length;
        return <Animated.View key={i} style={{ position: 'absolute', width: 10, height: 10, borderRadius: 5, backgroundColor: c,
          opacity: v.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 1, 0] }),
          transform: [{ translateX: v.interpolate({ inputRange: [0, 1], outputRange: [0, Math.cos(a) * 70] }) }, { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, Math.sin(a) * 28] }) }] }} />;
      })}
      <Animated.Text style={{ color: t.text, fontSize: 22, fontWeight: '800', transform: [{ scale: v.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0.4, 1.25, 1] }) }] }}>{text}</Animated.Text>
    </View>
  );
}

export default function Challenges() {
  const t = useTheme();
  const tr = useT();
  const { data, loading, reload } = useLoad(async () => {
    const [all, mine] = await Promise.all([listChallenges(), myChallenges()]);
    const byId = new Map(mine.map((m) => [m.challenge, m]));
    // Progress is computed server-side by challenge id; refresh it for everything joined and not yet claimed.
    const prog: Record<string, Prog> = {};
    await Promise.all(all.filter((c) => byId.has(c.id) && !byId.get(c.id)!.claimed).map(async (c) => { try { prog[c.id] = await challengeProgress(c.id); } catch { /* shown without progress */ } }));
    return { all, byId, prog, total: all.reduce((s, c) => s + (byId.get(c.id)?.claimed ? c.points : 0), 0) };
  });
  const [busy, setBusy] = useState('');
  const [burst, setBurst] = useState<{ id: string; n: number } | null>(null);

  const act = async (id: string, fn: () => Promise<unknown>) => {
    setBusy(id);
    try { await fn(); await reload(); } catch (e) { notify(tr('common.error'), errMsg(e)); } finally { setBusy(''); }
  };
  const claim = (c: Challenge) => act(c.id, async () => { await claimChallenge(c.id); setBurst({ id: c.id, n: c.points }); });

  const row = (c: Challenge, uc?: UserChallenge) => {
    const { title, desc } = challengeText(c);
    const p = data?.prog[c.id];
    const done = !!uc?.claimed || !!uc?.completed_at || !!p?.done;
    const pct = uc?.claimed ? 1 : p ? Math.min(1, p.progress / Math.max(1, p.target)) : 0;
    return (
      <Card key={c.id} style={{ gap: 10 }}>
        <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
          <Badge kind={c.kind} earned={!!uc?.claimed} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={{ color: t.text, fontWeight: '700', fontSize: 16 }}>{title}</Text>
            <Sub>{desc}</Sub>
            <Sub>{tr('ch.points', { n: c.points })} · {tr('ch.days', { n: c.duration_days })}</Sub>
          </View>
        </View>
        {uc ? (
          <>
            <View style={{ height: 8, borderRadius: 4, backgroundColor: t.track, overflow: 'hidden' }}>
              <View style={{ width: `${pct * 100}%`, height: 8, backgroundColor: done ? t.mint : t.primary }} />
            </View>
            <Sub>{uc.claimed ? tr('ch.claimed') : tr('ch.progress', { n: p?.progress ?? 0, total: p?.target ?? c.target })}</Sub>
            {done && !uc.claimed ? <Button title={tr('ch.claim')} icon="gift-outline" loading={busy === c.id} onPress={() => claim(c)} /> : null}
          </>
        ) : <Button kind="soft" title={tr('ch.join')} loading={busy === c.id} onPress={() => act(c.id, () => joinChallenge(c.id))} />}
        {burst?.id === c.id ? <Celebrate text={tr('ch.celebrate', { n: burst.n })} /> : null}
      </Card>
    );
  };

  if (!data) return <Screen><Stack.Screen options={{ title: tr('screen.challenges') }} />{loading ? <Spinner /> : <Empty icon="trophy-outline" text={tr('ch.empty')} />}</Screen>;
  const joined = data.all.filter((c) => data.byId.has(c.id));
  const open = data.all.filter((c) => !data.byId.has(c.id));
  return (
    <Screen>
      <Stack.Screen options={{ title: tr('screen.challenges') }} />
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Ionicons name="trophy" size={30} color={t.amber} />
        <View style={{ flex: 1 }}><Sub>{tr('ch.total')}</Sub></View>
        <Text style={{ color: t.text, fontSize: 26, fontWeight: '800' }}>{data.total}</Text>
      </Card>
      {!data.all.length ? <Empty icon="trophy-outline" text={tr('ch.empty')} /> : null}
      {joined.length ? <H>{tr('ch.active')}</H> : null}
      {joined.map((c) => row(c, data.byId.get(c.id)))}
      {open.length ? <H>{tr('ch.available')}</H> : null}
      {open.map((c) => row(c))}
    </Screen>
  );
}
