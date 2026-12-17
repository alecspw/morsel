import AsyncStorage from '@react-native-async-storage/async-storage';
import PocketBase, { AsyncAuthStore } from 'pocketbase';
import { t } from '../i18n';
import type { User } from './types';

export const DEFAULT_URL = 'http://localhost:8090';
const URL_KEY = 'morsel.server';
const AUTH_KEY = 'morsel.auth';

const store = new AsyncAuthStore({
  save: async (s) => AsyncStorage.setItem(AUTH_KEY, s),
  clear: async () => AsyncStorage.removeItem(AUTH_KEY),
  initial: AsyncStorage.getItem(AUTH_KEY),
});

export const pb = new PocketBase(DEFAULT_URL, store);
pb.autoCancellation(false);

export const cleanUrl = (u: string) => {
  let s = u.trim().replace(/\/+$/, '');
  if (s && !/^https?:\/\//i.test(s)) s = `http://${s}`;
  return s || DEFAULT_URL;
};

export async function loadServerUrl(): Promise<string> {
  const u = (await AsyncStorage.getItem(URL_KEY)) ?? DEFAULT_URL;
  pb.baseURL = u;
  return u;
}
export async function setServerUrl(u: string): Promise<string> {
  const url = cleanUrl(u);
  pb.baseURL = url;
  await AsyncStorage.setItem(URL_KEY, url);
  return url;
}

export type Health = { ok: boolean; ai: boolean; signup?: boolean; stt?: boolean };
export async function health(): Promise<Health> {
  return pb.send('/api/morsel/health', { method: 'GET' });
}

export const me = () => pb.authStore.record as User | null;
export const uid = () => pb.authStore.record!.id;

export function errMsg(e: unknown): string {
  const x = e as { response?: { message?: string; data?: Record<string, { message: string }> }; message?: string };
  const first = x?.response?.data && Object.values(x.response.data)[0]?.message;
  return first || x?.response?.message || x?.message || t('common.error');
}
