import { getLocales } from 'expo-localization';
import { useSyncExternalStore } from 'react';
import { de } from './de';
import { en } from './en';
import { es } from './es';
import { deSocial } from './de.social';
import { enSocial } from './en.social';
import { esSocial } from './es.social';

export type Key = keyof (typeof en & typeof enSocial);
export type Lang = 'en' | 'de' | 'es';
export const LANGS: { key: Lang; label: string }[] = [{ key: 'en', label: 'English' }, { key: 'de', label: 'Deutsch' }, { key: 'es', label: 'Español' }];
const dict: Record<Lang, Record<Key, string>> = { en: { ...en, ...enSocial }, de: { ...de, ...deSocial }, es: { ...es, ...esSocial } };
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

const fill = (s: string, vars?: Record<string, string | number>) =>
  vars ? s.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m)) : s;

export function t(key: Key, vars?: Record<string, string | number>): string {
  return fill(dict[current][key] ?? dict.en[key], vars);
}
/** Look up a key built at runtime (e.g. server-provided challenge keys); null when unknown. */
export function tryT(key: string, vars?: Record<string, string | number>): string | null {
  return key in dict.en ? t(key as Key, vars) : null;
}

/** Subscribes the component to language changes; returns t. */
export function useT() {
  useSyncExternalStore((cb) => { subs.add(cb); return () => { subs.delete(cb); }; }, () => current);
  return t;
}
