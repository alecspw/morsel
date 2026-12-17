import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { useT } from '../../i18n';
import { useTheme } from '../../theme';

const icons = { index: 'book', fasting: 'timer', recipes: 'restaurant', progress: 'stats-chart', profile: 'person' } as const;

export default function TabsLayout() {
  const t = useTheme();
  const tr = useT();
  return (
    <Tabs
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: t.primary,
        tabBarInactiveTintColor: t.sub,
        tabBarStyle: { backgroundColor: t.card, borderTopColor: t.line },
        tabBarLabelStyle: { fontWeight: '600' },
        tabBarIcon: ({ color, size, focused }) => {
          const n = icons[route.name as keyof typeof icons];
          return <Ionicons name={(focused ? n : `${n}-outline`) as keyof typeof Ionicons.glyphMap} size={size} color={color as string} />;
        },
      })}
    >
      <Tabs.Screen name="index" options={{ title: tr('tab.diary') }} />
      <Tabs.Screen name="fasting" options={{ title: tr('tab.fasting') }} />
      <Tabs.Screen name="recipes" options={{ title: tr('tab.recipes') }} />
      <Tabs.Screen name="progress" options={{ title: tr('tab.progress') }} />
      <Tabs.Screen name="profile" options={{ title: tr('tab.profile') }} />
    </Tabs>
  );
}
