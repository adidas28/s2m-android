import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  useColorScheme,
  View,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { StatusBar } from 'expo-status-bar';
import { fetch as expoFetch } from 'expo/fetch';
import { ShareIntentProvider, useShareIntentContext } from 'expo-share-intent';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { importRecipe, testConnection, type FetchLike } from './src/api';
import { DEFAULT_SETTINGS, loadHistory, loadSettings, saveHistory, saveSettings, type Settings } from './src/storage';
import { EMPTY_PROGRESS, type Job } from './src/types';
import { extractUrls, normaliseServerUrl } from './src/urls';
import type { Progress } from './src/sse';
import { BackgroundSetupModal, backgroundSummary, useBackgroundStatus } from './src/BackgroundSetup';

const fetchImpl = expoFetch as unknown as FetchLike;

export default function App() {
  return (
    <ShareIntentProvider>
      <SafeAreaProvider>
        <Main />
      </SafeAreaProvider>
    </ShareIntentProvider>
  );
}

function parseTags(s: string): string[] {
  return s
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean);
}

function newJob(url: string, tags: string[]): Job {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    url,
    tags,
    status: 'queued',
    progress: { ...EMPTY_PROGRESS },
    createdAt: Date.now(),
  };
}

function Main() {
  const scheme = useColorScheme();
  const c = scheme === 'dark' ? dark : light;
  const { hasShareIntent, shareIntent, resetShareIntent } = useShareIntentContext();

  const [loaded, setLoaded] = useState(false);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [view, setView] = useState<'import' | 'settings'>('import');
  const [urlInput, setUrlInput] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const running = useRef(false);

  // ---- load persisted state ----
  useEffect(() => {
    (async () => {
      const [s, h] = await Promise.all([loadSettings(), loadHistory()]);
      setSettings(s);
      setTagsInput(s.defaultTags);
      setJobs(h);
      if (!s.serverUrl) setView('settings');
      setLoaded(true);
    })();
  }, []);

  useEffect(() => {
    if (loaded) saveHistory(jobs).catch(() => {});
  }, [jobs, loaded]);

  const updateJob = useCallback((id: string, patch: Partial<Job>) => {
    setJobs((js) => js.map((j) => (j.id === id ? { ...j, ...patch } : j)));
  }, []);

  const enqueue = useCallback(
    (urls: string[], tags: string[]) => {
      if (urls.length === 0) return;
      setJobs((js) => [...urls.map((u) => newJob(u, tags)), ...js]);
    },
    [],
  );

  // ---- incoming shares ----
  useEffect(() => {
    if (!loaded || !hasShareIntent) return;
    const urls = extractUrls(shareIntent.webUrl ?? shareIntent.text);
    if (urls.length === 0) {
      Alert.alert('No link found', 'The shared content did not contain an http(s) link.');
    } else if (settings.autoImport && settings.serverUrl) {
      enqueue(urls, parseTags(settings.defaultTags));
      setView('import');
    } else {
      setUrlInput(urls.join('\n'));
      setView(settings.serverUrl ? 'import' : 'settings');
    }
    resetShareIntent();
  }, [loaded, hasShareIntent, shareIntent, settings, enqueue, resetShareIntent]);

  // ---- queue runner: one import at a time, like the web UI ----
  useEffect(() => {
    if (running.current || !settings.serverUrl) return;
    const next = [...jobs].reverse().find((j) => j.status === 'queued');
    if (!next) return;
    running.current = true;
    updateJob(next.id, { status: 'running', progress: { ...EMPTY_PROGRESS }, error: undefined });
    importRecipe(fetchImpl, settings, next.url, next.tags, (p: Progress) => updateJob(next.id, { progress: p }))
      .then((recipe) => updateJob(next.id, { status: 'done', recipe }))
      .catch((e: unknown) =>
        updateJob(next.id, { status: 'failed', error: e instanceof Error ? e.message : String(e) }),
      )
      .finally(() => {
        running.current = false;
        // nudge the effect to pick up the next queued job
        setJobs((js) => [...js]);
      });
  }, [jobs, settings, updateJob]);

  const submitManual = () => {
    const urls = extractUrls(urlInput);
    if (urls.length === 0) {
      Alert.alert('No link', 'Paste one or more http(s) links.');
      return;
    }
    enqueue(urls, parseTags(tagsInput));
    setUrlInput('');
  };

  if (!loaded) {
    return (
      <View style={[styles.center, { backgroundColor: c.bg }]}>
        <ActivityIndicator color={c.accent} />
      </View>
    );
  }

  return (
    <SafeAreaView style={[styles.flex, { backgroundColor: c.bg }]} edges={['top', 'left', 'right']}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <View style={[styles.header, { borderBottomColor: c.border }]}>
        <Text style={[styles.title, { color: c.text }]}>Social → Mealie</Text>
        <Pressable onPress={() => setView(view === 'import' ? 'settings' : 'import')} hitSlop={12}>
          <Text style={[styles.headerBtn, { color: c.accent }]}>{view === 'import' ? 'Settings' : 'Done'}</Text>
        </Pressable>
      </View>

      {view === 'settings' ? (
        <SettingsView
          c={c}
          initial={settings}
          onSave={async (s) => {
            await saveSettings(s);
            setSettings(s);
            setTagsInput(s.defaultTags);
            setView('import');
          }}
        />
      ) : (
        <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <FlatList
            data={jobs}
            keyExtractor={(j) => j.id}
            contentContainerStyle={styles.list}
            keyboardShouldPersistTaps="handled"
            ListHeaderComponent={
              <View style={[styles.card, { backgroundColor: c.card, borderColor: c.border }]}>
                <TextInput
                  style={[styles.input, styles.multiline, { color: c.text, borderColor: c.border }]}
                  placeholder="Paste a TikTok / Instagram / YouTube link (or share one to this app)"
                  placeholderTextColor={c.muted}
                  value={urlInput}
                  onChangeText={setUrlInput}
                  multiline
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="url"
                />
                <TextInput
                  style={[styles.input, { color: c.text, borderColor: c.border }]}
                  placeholder="Tags (comma-separated, optional)"
                  placeholderTextColor={c.muted}
                  value={tagsInput}
                  onChangeText={setTagsInput}
                  autoCapitalize="none"
                />
                <Pressable
                  style={({ pressed }) => [styles.button, { backgroundColor: c.accent, opacity: pressed ? 0.8 : 1 }]}
                  onPress={submitManual}
                >
                  <Text style={styles.buttonText}>Import recipe</Text>
                </Pressable>
                {jobs.length > 0 && (
                  <View style={styles.rowBetween}>
                    <Text style={[styles.section, { color: c.muted }]}>Imports</Text>
                    <Pressable
                      hitSlop={10}
                      onPress={() => setJobs((js) => js.filter((j) => j.status === 'running' || j.status === 'queued'))}
                    >
                      <Text style={{ color: c.accent }}>Clear finished</Text>
                    </Pressable>
                  </View>
                )}
              </View>
            }
            renderItem={({ item }) => (
              <JobCard
                mealieUrl={settings.mealieUrl}
                c={c}
                job={item}
                onRetry={() => updateJob(item.id, { status: 'queued', error: undefined })}
                onRemove={() => setJobs((js) => js.filter((j) => j.id !== item.id))}
              />
            )}
          />
        </KeyboardAvoidingView>
      )}
    </SafeAreaView>
  );
}

// ---------------------------------------------------------------------------

/** Swap the origin of the server-reported recipe link for the configured Mealie URL, keeping the path. */
function recipeLink(reported: string, mealieUrl: string): string {
  const cleaned = reported.replace(/["“”]/g, '');
  const m = cleaned.match(/^https?:\/\/[^/?#]+(.*)$/i);
  const base = mealieUrl.trim().replace(/\/+$/, '');
  return m && base ? base + m[1] : cleaned;
}

function JobCard({ c, job, mealieUrl, onRetry, onRemove }: { c: Palette; job: Job; mealieUrl: string; onRetry: () => void; onRemove: () => void }) {
  const busy = job.status === 'running' || job.status === 'queued';
  const [copied, setCopied] = useState(false);
  return (
    <View style={[styles.card, { backgroundColor: c.card, borderColor: c.border }]}>
      {job.recipe ? (
        <View style={styles.recipeRow}>
          {!!job.recipe.imageUrl && <Image source={{ uri: job.recipe.imageUrl }} style={styles.thumb} />}
          <View style={styles.flex}>
            <Text style={[styles.recipeName, { color: c.text }]} numberOfLines={2}>
              {job.recipe.name}
            </Text>
            <Text style={{ color: c.muted }} numberOfLines={2}>
              {job.recipe.description}
            </Text>
            <View style={styles.linkActions}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Copy recipe link"
                hitSlop={8}
                style={[styles.iconButton, { borderColor: c.border }]}
                onPress={async () => {
                  await Clipboard.setStringAsync(recipeLink(job.recipe!.url, mealieUrl));
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1500);
                }}
              >
                <Text style={styles.iconGlyph}>{copied ? '✅' : '📋'}</Text>
                <Text style={[styles.small, { color: c.accent }]}>{copied ? 'Copied' : 'Copy link'}</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Open recipe in Mealie"
                hitSlop={8}
                style={[styles.iconButton, { borderColor: c.border }]}
                onPress={() => Linking.openURL(recipeLink(job.recipe!.url, mealieUrl))}
              >
                <Text style={styles.iconGlyph}>🔗</Text>
                <Text style={[styles.small, { color: c.accent }]}>Open</Text>
              </Pressable>
            </View>
          </View>
        </View>
      ) : (
        <Text style={[styles.url, { color: c.text }]} numberOfLines={2}>
          {job.url}
        </Text>
      )}

      {busy && (
        <View style={styles.steps}>
          {job.status === 'queued' ? (
            <Text style={{ color: c.muted }}>Waiting…</Text>
          ) : (
            <>
              <Step c={c} label="Download" state={job.progress.videoDownloaded} active />
              <Step
                c={c}
                label="Transcribe"
                state={job.progress.audioTranscribed}
                active={job.progress.videoDownloaded === true}
              />
              <Step
                c={c}
                label="Create recipe"
                state={job.progress.recipeCreated}
                active={job.progress.videoDownloaded === true}
              />
            </>
          )}
        </View>
      )}

      {job.status === 'failed' && <Text style={[styles.error, { color: c.error }]}>{job.error}</Text>}

      {!busy && (
        <View style={styles.actions}>
          {job.status === 'failed' && (
            <Pressable onPress={onRetry} hitSlop={10}>
              <Text style={{ color: c.accent, fontWeight: '600' }}>Retry</Text>
            </Pressable>
          )}
          <Pressable onPress={onRemove} hitSlop={10}>
            <Text style={{ color: c.muted }}>Remove</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

function Step({ c, label, state, active }: { c: Palette; label: string; state: boolean | null; active: boolean }) {
  let icon: ReactNode;
  if (state === true) icon = <Text style={{ color: c.ok }}>✓</Text>;
  else if (state === false) icon = <Text style={{ color: c.error }}>✕</Text>;
  else if (active) icon = <ActivityIndicator size="small" color={c.accent} />;
  else icon = <Text style={{ color: c.muted }}>•</Text>;
  return (
    <View style={styles.step}>
      <View style={styles.stepIcon}>{icon}</View>
      <Text style={{ color: c.text }}>{label}</Text>
    </View>
  );
}

function SettingsView({ c, initial, onSave }: { c: Palette; initial: Settings; onSave: (s: Settings) => void }) {
  const [s, setS] = useState(initial);
  const [status, setStatus] = useState<{ ok: boolean; msg: string } | null>(null);
  const [testing, setTesting] = useState(false);
  const [bgOpen, setBgOpen] = useState(false);
  const bg = useBackgroundStatus();
  const bgSummary = backgroundSummary(bg.exempt, bg.manual);
  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => setS((p) => ({ ...p, [k]: v }));
  const normalised = useMemo(() => ({ ...s, serverUrl: normaliseServerUrl(s.serverUrl) }), [s]);

  const test = async () => {
    setTesting(true);
    setStatus(null);
    try {
      setStatus({ ok: true, msg: await testConnection(fetchImpl, normalised) });
    } catch (e) {
      setStatus({ ok: false, msg: e instanceof Error ? e.message : String(e) });
    } finally {
      setTesting(false);
    }
  };

  const field = (label: string, key: 'serverUrl' | 'mealieUrl' | 'defaultTags' | 'authHeaderName' | 'authHeaderValue', props = {}) => (
    <View style={styles.field}>
      <Text style={[styles.label, { color: c.muted }]}>{label}</Text>
      <TextInput
        style={[styles.input, { color: c.text, borderColor: c.border }]}
        value={s[key]}
        onChangeText={(v) => set(key, v)}
        autoCapitalize="none"
        autoCorrect={false}
        placeholderTextColor={c.muted}
        {...props}
      />
    </View>
  );

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.list}>
          <View style={[styles.card, { backgroundColor: c.card, borderColor: c.border }]}>
            {field('Social To Mealie server URL', 'serverUrl', {
              placeholder: 'https://social-to-mealie.example.com or http://192.168.1.10:4000',
              keyboardType: 'url',
            })}
            {field('Mealie URL (optional, for "Open in Mealie" links)', 'mealieUrl', {
              placeholder: 'https://mealie.example.com',
              keyboardType: 'url',
            })}
            {field('Default tags (comma-separated)', 'defaultTags', { placeholder: 'e.g. social, to-try' })}

            <View style={[styles.rowBetween, styles.field]}>
              <View style={styles.flex}>
                <Text style={{ color: c.text }}>Import shared links immediately</Text>
                <Text style={[styles.small, { color: c.muted }]}>
                  Off: shared links are just filled in for you to review.
                </Text>
              </View>
              <Switch value={s.autoImport} onValueChange={(v) => set('autoImport', v)} />
            </View>

            {Platform.OS === 'android' && (
              <>
                <Text style={[styles.section, { color: c.muted }]}>Background imports</Text>
                <Text style={{ color: bgSummary.ok ? c.ok : c.muted, marginBottom: 4 }}>
                  {bgSummary.ok ? '✓ ' : ''}
                  {bgSummary.text}
                </Text>
                <Pressable
                  style={({ pressed }) => [
                    styles.button,
                    { backgroundColor: 'transparent', borderWidth: 1, borderColor: c.accent, opacity: pressed ? 0.7 : 1 },
                  ]}
                  onPress={() => setBgOpen(true)}
                >
                  <Text style={[styles.buttonText, { color: c.accent }]}>
                    {bgSummary.ok ? 'Review background settings' : 'Allow running in background…'}
                  </Text>
                </Pressable>
                <BackgroundSetupModal visible={bgOpen} onClose={() => setBgOpen(false)} c={c} status={bg} />
              </>
            )}

            <Text style={[styles.section, { color: c.muted }]}>Reverse proxy auth (optional)</Text>
            {field('Header name', 'authHeaderName', { placeholder: 'e.g. Authorization or X-Api-Key' })}
            {field('Header value', 'authHeaderValue', { placeholder: 'e.g. Basic dXNlcjpwYXNz', secureTextEntry: true })}

            <Pressable
              style={({ pressed }) => [
                styles.button,
                { backgroundColor: 'transparent', borderWidth: 1, borderColor: c.accent, opacity: pressed ? 0.7 : 1 },
              ]}
              onPress={test}
              disabled={!normalised.serverUrl || testing}
            >
              {testing ? (
                <ActivityIndicator color={c.accent} />
              ) : (
                <Text style={[styles.buttonText, { color: c.accent }]}>Test connection</Text>
              )}
            </Pressable>
            {status && <Text style={{ color: status.ok ? c.ok : c.error, marginTop: 8 }}>{status.msg}</Text>}

            <Pressable
              style={({ pressed }) => [styles.button, { backgroundColor: c.accent, opacity: pressed ? 0.8 : 1 }]}
              onPress={() => {
                if (!normalised.serverUrl) {
                  Alert.alert('Server URL required', 'Enter the address you use in the browser.');
                  return;
                }
                onSave(normalised);
              }}
            >
              <Text style={styles.buttonText}>Save</Text>
            </Pressable>
          </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

// ---------------------------------------------------------------------------

type Palette = typeof light;
const light = {
  bg: '#F6F4F1',
  card: '#FFFFFF',
  border: '#E4DFD8',
  text: '#1F1B16',
  muted: '#7A7168',
  accent: '#D9731C',
  ok: '#2E8B57',
  error: '#C0392B',
};
const dark: Palette = {
  bg: '#141210',
  card: '#1E1B18',
  border: '#332E29',
  text: '#F2EDE6',
  muted: '#A0968B',
  accent: '#F08A35',
  ok: '#4CC38A',
  error: '#FF6B5E',
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  title: { fontSize: 20, fontWeight: '700' },
  headerBtn: { fontSize: 16, fontWeight: '600' },
  list: { padding: 12, gap: 12, paddingBottom: 40 },
  card: { borderRadius: 12, borderWidth: StyleSheet.hairlineWidth, padding: 14 },
  input: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, marginBottom: 10 },
  multiline: { minHeight: 80, textAlignVertical: 'top' },
  button: { borderRadius: 8, paddingVertical: 12, alignItems: 'center', marginTop: 6 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 14, gap: 12 },
  section: { fontSize: 13, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5, marginTop: 14, marginBottom: 8 },
  field: { marginBottom: 4 },
  label: { fontSize: 13, marginBottom: 4 },
  small: { fontSize: 12, marginTop: 2 },
  url: { fontSize: 14 },
  steps: { marginTop: 10, gap: 6 },
  step: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stepIcon: { width: 22, alignItems: 'center' },
  error: { marginTop: 8 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 20, marginTop: 10 },
  recipeRow: { flexDirection: 'row', gap: 12 },
  linkActions: { flexDirection: 'row', gap: 8, marginTop: 8 },
  iconButton: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6 },
  iconGlyph: { fontSize: 14 },
  thumb: { width: 72, height: 72, borderRadius: 8, backgroundColor: '#0002' },
  recipeName: { fontSize: 16, fontWeight: '600', marginBottom: 2 },
});
