import { getLocales } from 'expo-localization';
import { useSyncExternalStore } from 'react';
import { de } from './de';
import { en } from './en';
import { es } from './es';

export type Key = keyof typeof en;
export type Lang = 'en' | 'de' | 'es';
export const LANGS: { key: Lang; label: string }[] = [{ key: 'en', label: 'English' }, { key: 'de', label: 'Deutsch' }, { key: 'es', label: 'Español' }];
const dict: Record<Lang, Record<Key, string>> = { en, de, es };
const TAGS: Record<Lang, string> = { en: 'en-US', de: 'de-DE', es: 'es-ES' };

const asLang = (v?: string | null): Lang | null => (v === 'en' || v === 'de' || v === 'es' ? v : null);
const device = (): Lang => asLang(getLocales()[0]?.languageCode) ?? 'en';

let current: Lang = device();
const subs = new Set<() => void>();

/** Switch language; an unset or unsupported value falls back to the device locale. */
export function setLang(v?: string | null) {
  const next = asLang(v) ?? device();
  if (next === current) return;
  current = next;
  subs.forEach((f) => f());
}
export const getLang = () => current;
/** BCP-47 tag for toLocaleDateString and friends. */
export const loc = () => TAGS[current];

export function t(key: Key, vars?: Record<string, string | number>): string {
  const s = dict[current][key] ?? en[key];
  return vars ? s.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m)) : s;
}

/** Subscribes the component to language changes; returns t. */
export function useT() {
  useSyncExternalStore((cb) => { subs.add(cb); return () => { subs.delete(cb); }; }, () => current);
  return t;
}
