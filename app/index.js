import { Platform } from 'react-native';
import 'expo-router/entry';

// Android home-screen widgets need a headless task registered at startup; skipped on web/iOS.
if (Platform.OS === 'android') {
  try { require('./src/widgets/register'); } catch { /* Expo Go: native widget module is absent */ }
}
