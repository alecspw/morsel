import { Ionicons } from '@expo/vector-icons';
import { Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useT } from '../i18n';
import { useOffline } from '../lib/offline';
import { useTheme } from '../theme';

/** Small pill shown while offline, serving saved data, or with writes waiting to sync. */
export function OfflineBanner() {
  const t = useTheme();
  const tr = useT();
  const ins = useSafeAreaInsets();
  const { online, stale, pending } = useOffline();
  if (online && !stale && !pending) return null;
  const parts = [!online || stale ? tr('offline.showing') : tr('offline.syncing'), pending ? tr('offline.pending', { n: pending }) : ''].filter(Boolean);
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: ins.top + 2, left: 0, right: 0, alignItems: 'center', zIndex: 10 }}>
      <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center', backgroundColor: t.amber, paddingHorizontal: 12, paddingVertical: 5, borderRadius: 999 }}>
        <Ionicons name={online ? 'sync' : 'cloud-offline-outline'} size={14} color="#1F2A44" />
        <Text style={{ color: '#1F2A44', fontSize: 12, fontWeight: '700' }}>{parts.join('  ·  ')}</Text>
      </View>
    </View>
  );
}
