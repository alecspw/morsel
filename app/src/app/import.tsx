import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { useState } from 'react';
import { Platform, Text, View } from 'react-native';
import { Button, Card, Divider, ErrorText, H, Row, Screen, Sub } from '../components/ui';
import { useT } from '../i18n';
import { uploadImport } from '../lib/api';
import { formatOf, previewImport, type ImportResult, type Preview } from '../lib/importer';
import { errMsg } from '../lib/pb';
import { useTheme } from '../theme';

export default function Import() {
  const t = useTheme();
  const tr = useT();
  const [file, setFile] = useState<{ name: string; text: string } | null>(null);
  const [prev, setPrev] = useState<Preview | null>(null);
  const [res, setRes] = useState<ImportResult | null>(null);
  const [help, setHelp] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const pick = async () => {
    setErr(''); setRes(null);
    try {
      const r = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'text/csv', 'text/comma-separated-values', 'text/plain', '*/*'], copyToCacheDirectory: true });
      if (r.canceled) return;
      const a = r.assets[0];
      const format = formatOf(a.name);
      if (!format) throw new Error(tr('import.badType'));
      const text = Platform.OS === 'web' && a.file ? await a.file.text() : await new File(a.uri).text();
      setPrev(previewImport(format, text)); setFile({ name: a.name, text });
    } catch (e) { setFile(null); setPrev(null); setErr((e as Error).message === 'empty' ? tr('import.empty') : e instanceof SyntaxError ? tr('import.badJson') : errMsg(e)); }
  };
  const upload = async () => {
    if (!file || !prev) return;
    setBusy(true); setErr('');
    try { setRes(await uploadImport(prev.format, file.text)); setFile(null); setPrev(null); } catch (e) { setErr(errMsg(e)); } finally { setBusy(false); }
  };

  return (
    <Screen footer={prev ? <Button title={tr('import.upload', { n: prev.total })} icon="cloud-upload-outline" loading={busy} onPress={upload} /> : undefined} bottomInset>
      <Sub>{tr('import.intro')}</Sub>
      <Button kind="soft" icon="document-outline" title={file ? file.name : tr('import.pick')} onPress={pick} />
      <ErrorText>{err}</ErrorText>

      {prev ? (
        <Card>
          <H>{tr('import.preview')}</H>
          {prev.counts.map((c, i) => <View key={c.name}>{i ? <Divider /> : null}<Row title={c.name} right={<Text style={{ color: t.text, fontWeight: '700' }}>{c.n}</Text>} /></View>)}
          <Sub style={{ marginTop: 8 }}>{tr('import.firstRows')}</Sub>
          {prev.sample.map((s, i) => <Text key={i} numberOfLines={1} style={{ color: t.text, fontSize: 13, fontFamily: Platform.select({ ios: 'Menlo', default: 'monospace' }) }}>{s}</Text>)}
        </Card>
      ) : null}

      {res ? (
        <Card>
          <H>{tr('import.result')}</H>
          {Object.entries(res.imported).map(([k, n]) => <Row key={k} title={k} right={<Text style={{ color: t.mint, fontWeight: '700' }}>+{n}</Text>} />)}
          <Sub>{tr('import.skipped', { n: res.skipped })}</Sub>
          {res.errors.length ? <Text style={{ color: t.red, fontWeight: '700', marginTop: 8 }}>{tr('import.errors', { n: res.errors.length })}</Text> : null}
          {res.errors.slice(0, 20).map((e, i) => <Sub key={i}>{tr('import.errRow', { row: e.row, msg: e.message })}</Sub>)}
        </Card>
      ) : null}

      <Card>
        <Row icon="help-circle-outline" color={t.blue} title={tr('import.csvHelp')} onPress={() => setHelp(!help)} />
        {help ? <Sub style={{ marginTop: 6 }}>{tr('import.csvHelpBody')}</Sub> : null}
      </Card>
    </Screen>
  );
}
