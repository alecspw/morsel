import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

export type WidgetSnapshot = {
  kcalEaten: number; kcalGoal: number; kcalBurned?: number;
  /** Active fast: ISO start and target hours; null when not fasting. */
  fast: { start: string; targetHours: number } | null;
  updatedAt?: string;
};
export const WIDGET_KEY = 'morsel.widgetSnapshot';
export const IOS_APP_GROUP = 'group.app.morsel.tracker';
export const WIDGET_NAMES = ['CaloriesWidget', 'FastingWidget'] as const;

export const readSnapshot = async (): Promise<WidgetSnapshot | null> => {
  try { return JSON.parse((await AsyncStorage.getItem(WIDGET_KEY)) ?? 'null'); } catch { return null; }
};

/** Persist the latest numbers and redraw the home-screen widgets. No-op on web and in Expo Go. */
export async function updateWidgets(snapshot: WidgetSnapshot): Promise<boolean> {
  await AsyncStorage.setItem(WIDGET_KEY, JSON.stringify({ ...snapshot, updatedAt: new Date().toISOString() }));
  if (Platform.OS === 'ios') {
    try { // App Group UserDefaults read by the WidgetKit extension in targets/widget
      const { ExtensionStorage } = require('@bacons/apple-targets') as typeof import('@bacons/apple-targets');
      new ExtensionStorage(IOS_APP_GROUP).set('snapshot', JSON.stringify(snapshot));
      ExtensionStorage.reloadWidget();
      return true;
    } catch { return false; } // Expo Go / build without the native module
  }
  if (Platform.OS !== 'android') return false;
  try {
    const { requestWidgetUpdate } = require('react-native-android-widget') as typeof import('react-native-android-widget');
    const { renderWidget } = require('../widgets/render') as typeof import('../widgets/render');
    await Promise.all(WIDGET_NAMES.map((widgetName) => requestWidgetUpdate({ widgetName, renderWidget: () => renderWidget(widgetName, snapshot) })));
    return true;
  } catch { return false; } // Expo Go / dev client without the native module
}
