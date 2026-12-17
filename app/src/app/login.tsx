import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, ErrorText, Field, Screen, Segmented, Sub } from '../components/ui';
import { DEFAULT_URL, errMsg, health, loadServerUrl, pb, setServerUrl } from '../lib/pb';
import { useTheme } from '../theme';

export default function Login() {
  const t = useTheme();
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [url, setUrl] = useState(DEFAULT_URL);
  const [status, setStatus] = useState<'idle' | 'ok' | 'bad'>('idle');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const check = async (u: string) => {
    const clean = await setServerUrl(u);
    setUrl(clean);
    try { setStatus((await health()).ok ? 'ok' : 'bad'); } catch { setStatus('bad'); }
  };
  useEffect(() => { loadServerUrl().then((u) => { setUrl(u); check(u); }); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = async () => {
    setErr(''); setBusy(true);
    try {
      await setServerUrl(url);
      if (mode === 'up') {
        if (pw.length < 8) throw new Error('Password needs at least 8 characters');
        await pb.collection('users').create({ email, password: pw, passwordConfirm: pw, name });
      }
      await pb.collection('users').authWithPassword(email, pw);
    } catch (e) { setErr(errMsg(e)); } finally { setBusy(false); }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }}>
      <Screen>
        <View style={{ alignItems: 'center', gap: 8, paddingVertical: 24 }}>
          <View style={{ width: 84, height: 84, borderRadius: 28, backgroundColor: t.coral, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="leaf" size={44} color="#fff" />
          </View>
          <Text style={{ fontSize: 34, fontWeight: '800', color: t.text, letterSpacing: -1 }}>Morsel</Text>
          <Sub>Eat well. Fast smart. Own your data.</Sub>
        </View>
        <Segmented value={mode} onChange={setMode} options={[{ key: 'in', label: 'Log in' }, { key: 'up', label: 'Create account' }]} />
        <Field label="Server" value={url} onChangeText={setUrl} onBlur={() => check(url)} keyboardType="url" autoCorrect={false} placeholder={DEFAULT_URL} />
        <Text style={{ color: status === 'ok' ? t.mint : status === 'bad' ? t.red : t.sub, fontSize: 13, marginTop: -8 }}>
          {status === 'ok' ? 'Connected' : status === 'bad' ? 'Cannot reach a Morsel server at this address' : 'Your self-hosted Morsel server'}
        </Text>
        {mode === 'up' ? <Field label="Name" value={name} onChangeText={setName} autoCapitalize="words" /> : null}
        <Field label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoComplete="email" />
        <Field label="Password" value={pw} onChangeText={setPw} secureTextEntry autoComplete="password" onSubmitEditing={submit} />
        <ErrorText>{err}</ErrorText>
        <Button title={mode === 'in' ? 'Log in' : 'Create account'} onPress={submit} loading={busy} disabled={!email || !pw} />
      </Screen>
    </SafeAreaView>
  );
}
