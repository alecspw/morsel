import { Alert, Platform } from 'react-native';
import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { t } from '../i18n';

export function confirm(title: string, message: string, onOk: () => void, okLabel = t('common.delete')) {
  if (Platform.OS === 'web') {
    if (window.confirm(`${title}\n${message}`)) onOk();
    return;
  }
  Alert.alert(title, message, [{ text: t('common.cancel'), style: 'cancel' }, { text: okLabel, style: 'destructive', onPress: onOk }]);
}
export function notify(title: string, message?: string) {
  if (Platform.OS === 'web') window.alert(message ? `${title}\n${message}` : title);
  else Alert.alert(title, message);
}

/** Loads on focus (so tabs refresh after add-flows) and exposes reload. */
export function useLoad<T>(fn: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const ref = useRef(fn);
  ref.current = fn;
  const reload = useCallback(async () => {
    try { setError(''); setData(await ref.current()); } catch (e) { setError((e as Error).message); } finally { setLoading(false); }
  }, []);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useFocusEffect(useCallback(() => { reload(); }, [reload, ...deps]));
  return { data, loading, error, reload, setData };
}

export const num = (s: string) => {
  const n = parseFloat(s.replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
};
export const todayKey = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
