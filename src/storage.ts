import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import type { Job } from './types';

export type Settings = {
  serverUrl: string;
  /** Optional public Mealie address used for "Open in Mealie" links (overrides the server-reported origin). */
  mealieUrl: string;
  /** Comma-separated Mealie tags sent with every import. */
  defaultTags: string;
  /** Start the import as soon as a link is shared in. */
  autoImport: boolean;
  /** Optional header for a reverse proxy / SSO in front of the server. */
  authHeaderName: string;
  authHeaderValue: string;
};

export const DEFAULT_SETTINGS: Settings = {
  serverUrl: '',
  mealieUrl: '',
  defaultTags: '',
  autoImport: true,
  authHeaderName: '',
  authHeaderValue: '',
};

const SETTINGS_KEY = 'settings.v1';
const SECRET_KEY = 'authHeaderValue';
const HISTORY_KEY = 'history.v1';
const HISTORY_LIMIT = 50;

export async function loadSettings(): Promise<Settings> {
  try {
    const raw = await AsyncStorage.getItem(SETTINGS_KEY);
    const stored = raw ? (JSON.parse(raw) as Partial<Settings>) : {};
    const secret = (await SecureStore.getItemAsync(SECRET_KEY)) ?? '';
    return { ...DEFAULT_SETTINGS, ...stored, authHeaderValue: secret };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export async function saveSettings(s: Settings): Promise<void> {
  const { authHeaderValue, ...rest } = s;
  await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(rest));
  if (authHeaderValue) await SecureStore.setItemAsync(SECRET_KEY, authHeaderValue);
  else await SecureStore.deleteItemAsync(SECRET_KEY);
}

export async function loadHistory(): Promise<Job[]> {
  try {
    const raw = await AsyncStorage.getItem(HISTORY_KEY);
    const jobs = raw ? (JSON.parse(raw) as Job[]) : [];
    // Anything that was mid-flight when the app was killed can't be resumed.
    return jobs.map((j) =>
      j.status === 'running' || j.status === 'queued'
        ? { ...j, status: 'failed', error: 'Interrupted: the app was closed before it finished. Settings → Background imports can prevent this.' }
        : j,
    );
  } catch {
    return [];
  }
}

export async function saveHistory(jobs: Job[]): Promise<void> {
  await AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(jobs.slice(0, HISTORY_LIMIT)));
}
