import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { Linking, Text, View } from 'react-native';
import { Button, Card, H, Screen, Sub } from '../components/ui';
import { useTheme } from '../theme';

export default function About() {
  const t = useTheme();
  return (
    <Screen>
      <View style={{ alignItems: 'center', gap: 8, paddingVertical: 16 }}>
        <View style={{ width: 72, height: 72, borderRadius: 24, backgroundColor: t.coral, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="leaf" size={38} color="#fff" /></View>
        <Text style={{ fontSize: 28, fontWeight: '800', color: t.text }}>Morsel</Text>
        <Sub>Version {Constants.expoConfig?.version ?? '1.0.0'}</Sub>
      </View>
      <Card>
        <H>Free software</H>
        <Text style={{ color: t.text, lineHeight: 22 }}>Morsel is free and open source under the GNU Affero General Public License v3.0 (AGPL-3.0). Every feature is included; there is no paywall, no ads and no tracking. Your data lives on the server you run.</Text>
        <Text style={{ color: t.text, lineHeight: 22, marginTop: 10 }}>You may use, study, change and share it. If you run a modified version as a network service, you must offer its source to your users.</Text>
        <Button kind="soft" title="Read the licence" onPress={() => Linking.openURL('https://www.gnu.org/licenses/agpl-3.0.html')} style={{ marginTop: 14 }} />
      </Card>
      <Card>
        <H>Credits</H>
        <Sub>Packaged-food data comes from Open Food Facts contributors under the Open Database Licence. Icons are from the Ionicons set (MIT). Backend: PocketBase.</Sub>
      </Card>
      <Card><Sub>Morsel provides general nutrition information and is not a medical device. Talk to a health professional before big changes to your diet.</Sub></Card>
    </Screen>
  );
}
