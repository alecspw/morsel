import { Platform } from 'react-native';
import { pb } from './pb';

export type Provider = { name: string; displayName: string };

/** Enabled OAuth2 providers on the server; empty on any failure (older servers, offline). */
export async function oauthProviders(): Promise<Provider[]> {
  try {
    const m = (await pb.collection('users').listAuthMethods()) as { oauth2?: { enabled?: boolean; providers?: Provider[] } };
    return m.oauth2?.enabled === false ? [] : m.oauth2?.providers ?? [];
  } catch { return []; }
}

export const providerIcon = (name: string) => {
  const n = name.toLowerCase();
  const map: Record<string, string> = { google: 'logo-google', apple: 'logo-apple', github: 'logo-github', microsoft: 'logo-microsoft', discord: 'logo-discord', twitter: 'logo-twitter', facebook: 'logo-facebook', gitlab: 'logo-gitlab' };
  return (map[n] ?? 'log-in-outline') as never;
};

/** Web uses the SDK popup; native opens the system browser while the SDK waits on its realtime channel. */
export async function signInWithProvider(provider: string) {
  if (Platform.OS === 'web') return pb.collection('users').authWithOAuth2({ provider });
  // PocketBase's OAuth2 flow listens over SSE; React Native has no EventSource.
  const g = globalThis as { EventSource?: unknown };
  if (!g.EventSource) g.EventSource = require('react-native-sse').default;
  const WebBrowser = require('expo-web-browser') as typeof import('expo-web-browser');
  try {
    return await pb.collection('users').authWithOAuth2({ provider, urlCallback: (url) => { WebBrowser.openBrowserAsync(url).catch(() => {}); } });
  } finally { WebBrowser.dismissBrowser?.(); }
}
