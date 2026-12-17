import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { Linking, Text, View } from 'react-native';
import { useT } from '../i18n';
import { Button, Card, H, Screen, Sub } from '../components/ui';
import { useTheme } from '../theme';

export default function About() {
  const t = useTheme();
  const tr = useT();
  return (
    <Screen>
      <View style={{ alignItems: 'center', gap: 8, paddingVertical: 16 }}>
        <View style={{ width: 72, height: 72, borderRadius: 24, backgroundColor: t.coral, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="leaf" size={38} color="#fff" /></View>
        <Text style={{ fontSize: 28, fontWeight: '800', color: t.text }}>Morsel</Text>
        <Sub>{tr('about.version', { v: Constants.expoConfig?.version ?? '1.0.0' })}</Sub>
      </View>
      <Card>
        <H>{tr('about.free')}</H>
        <Text style={{ color: t.text, lineHeight: 22 }}>{tr('about.freeText')}</Text>
        <Text style={{ color: t.text, lineHeight: 22, marginTop: 10 }}>{tr('about.freeText2')}</Text>
        <Button kind="soft" title={tr('about.read')} onPress={() => Linking.openURL('https://www.gnu.org/licenses/agpl-3.0.html')} style={{ marginTop: 14 }} />
      </Card>
      <Card>
        <H>{tr('about.credits')}</H>
        <Sub>{tr('about.creditsText')}</Sub>
      </Card>
      <Card><Sub>{tr('about.disclaimer')}</Sub></Card>
    </Screen>
  );
}
