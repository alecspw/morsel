import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, ErrorText, Field, Screen, Segmented, Sub } from '../components/ui';
import { useT } from '../i18n';
import { oauthProviders, providerIcon, signInWithProvider, type Provider } from '../lib/oauth';
import { DEFAULT_URL, errMsg, health, loadServerUrl, pb, setServerUrl } from '../lib/pb';
import { useTheme } from '../theme';

export default function Login() {
  const t = useTheme();
  const tr = useT();
  const [signup, setSignup] = useState(true);
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [url, setUrl] = useState(DEFAULT_URL);
  const [status, setStatus] = useState<'idle' | 'ok' | 'bad'>('idle');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [providers, setProviders] = useState<Provider[]>([]);

  const check = async (u: string) => {
    const clean = await setServerUrl(u);
    setUrl(clean);
    try { const h = await health(); setStatus(h.ok ? 'ok' : 'bad'); setProviders(h.ok ? await oauthProviders() : []); setSignup(h.signup !== false); if (h.signup === false) setMode('in'); } catch { setStatus('bad'); setProviders([]); }
  };
  useEffect(() => { loadServerUrl().then((u) => { setUrl(u); check(u); }); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = async () => {
    setErr(''); setBusy(true);
    try {
      await setServerUrl(url);
      if (mode === 'up') {
        if (pw.length < 8) throw new Error(tr('login.pwShort'));
        await pb.collection('users').create({ email, password: pw, passwordConfirm: pw, name });
      }
      await pb.collection('users').authWithPassword(email, pw);
    } catch (e) { setErr(errMsg(e)); } finally { setBusy(false); }
  };

  const oauth = async (name: string) => {
    setErr(''); setBusy(true);
    try { await setServerUrl(url); await signInWithProvider(name); } catch (e) { setErr(`${tr('login.oauthFail')}: ${errMsg(e)}`); } finally { setBusy(false); }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }}>
      <Screen>
        <View style={{ alignItems: 'center', gap: 8, paddingVertical: 24 }}>
          <View style={{ width: 84, height: 84, borderRadius: 28, backgroundColor: t.coral, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="leaf" size={44} color="#fff" />
          </View>
          <Text style={{ fontSize: 34, fontWeight: '800', color: t.text, letterSpacing: -1 }}>Morsel</Text>
          <Sub>{tr('login.tagline')}</Sub>
        </View>
        {signup ? <Segmented value={mode} onChange={setMode} options={[{ key: 'in', label: tr('login.in') }, { key: 'up', label: tr('login.up') }]} /> : <Sub style={{ textAlign: 'center' }}>{tr('login.closed')}</Sub>}
        <Field label={tr('login.server')} value={url} onChangeText={setUrl} onBlur={() => check(url)} keyboardType="url" autoCorrect={false} placeholder={DEFAULT_URL} />
        <Text style={{ color: status === 'ok' ? t.mint : status === 'bad' ? t.red : t.sub, fontSize: 13, marginTop: -8 }}>
          {status === 'ok' ? tr('login.connected') : status === 'bad' ? tr('login.cannotReach') : tr('login.selfHosted')}
        </Text>
        {mode === 'up' ? <Field label={tr('login.name')} value={name} onChangeText={setName} autoCapitalize="words" /> : null}
        <Field label={tr('login.email')} value={email} onChangeText={setEmail} keyboardType="email-address" autoComplete="email" />
        <Field label={tr('login.password')} value={pw} onChangeText={setPw} secureTextEntry autoComplete="password" onSubmitEditing={submit} />
        <ErrorText>{err}</ErrorText>
        <Button title={mode === 'in' ? tr('login.in') : tr('login.up')} onPress={submit} loading={busy} disabled={!email || !pw} />
        {providers.length ? (
          <>
            <Sub style={{ textAlign: 'center' }}>{tr('login.or')}</Sub>
            {providers.map((p) => <Button key={p.name} kind="soft" icon={providerIcon(p.name)} title={p.displayName || p.name} onPress={() => oauth(p.name)} disabled={busy} />)}
          </>
        ) : null}
      </Screen>
    </SafeAreaView>
  );
}
