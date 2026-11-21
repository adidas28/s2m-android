import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, AppState, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  isIgnoringBatteryOptimizations,
  openAppDetails,
  openDontKillMyApp,
  requestIgnoreBatteryOptimizations,
  vendorInfo,
} from './background';

export type Colors = {
  bg: string;
  card: string;
  border: string;
  text: string;
  muted: string;
  accent: string;
  ok: string;
  error: string;
};

const MANUAL_KEY = 'background.manualSteps.v1';
type Manual = { appInfo: boolean; vendor: boolean };

/** Re-reads the battery-optimization state, including when the user comes back from Android settings. */
export function useBackgroundStatus() {
  const [exempt, setExempt] = useState<boolean | null>(null);
  const [manual, setManual] = useState<Manual>({ appInfo: false, vendor: false });

  const refresh = useCallback(async () => {
    setExempt(await isIgnoringBatteryOptimizations());
    try {
      const raw = await AsyncStorage.getItem(MANUAL_KEY);
      if (raw) setManual(JSON.parse(raw));
    } catch {}
  }, []);

  useEffect(() => {
    refresh();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && refresh());
    return () => sub.remove();
  }, [refresh]);

  const markManual = useCallback(async (k: keyof Manual, v: boolean) => {
    setManual((prev) => {
      const next = { ...prev, [k]: v };
      AsyncStorage.setItem(MANUAL_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  return { exempt, manual, refresh, markManual };
}

/** One-line summary for the Settings screen. */
export function backgroundSummary(exempt: boolean | null, manual: Manual): { ok: boolean; text: string } {
  if (exempt === null) return { ok: false, text: 'Status unknown' };
  if (!exempt) return { ok: false, text: 'Not set up: Android may pause imports when you leave the app' };
  if (!manual.appInfo) return { ok: false, text: 'Partly set up: 1 of 2 steps done' };
  return { ok: true, text: 'Allowed to run in the background' };
}

export function BackgroundSetupModal({
  visible,
  onClose,
  c,
  status,
}: {
  visible: boolean;
  onClose: () => void;
  c: Colors;
  status: ReturnType<typeof useBackgroundStatus>;
}) {
  const { exempt, manual, refresh, markManual } = status;
  const vendor = vendorInfo();
  const [busy, setBusy] = useState(false);

  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await fn();
    } finally {
      await refresh();
      setBusy(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} presentationStyle="pageSheet">
      <SafeAreaView style={[styles.flex, { backgroundColor: c.bg }]}>
        <View style={[styles.header, { borderBottomColor: c.border }]}>
          <Text style={[styles.title, { color: c.text }]}>Run in background</Text>
          <Pressable onPress={onClose} hitSlop={12}>
            <Text style={[styles.headerBtn, { color: c.accent }]}>Done</Text>
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={styles.body}>
          <Text style={[styles.intro, { color: c.muted }]}>
            An import takes a minute or two. If you switch back to Instagram or TikTok, Android's battery saver can
            pause or close this app and the import is cancelled. These steps use Android's own settings to let it
            finish. You can undo them at any time in App info.
          </Text>

          <StepCard
            c={c}
            n={1}
            title="Turn off battery optimization"
            done={exempt === true}
            body={
              exempt
                ? 'Done. Social to Mealie is exempt from battery optimization.'
                : 'Android will ask "Let app always run in background?". Tap Allow.'
            }
            action={exempt ? undefined : { label: 'Open Android prompt', onPress: () => run(requestIgnoreBatteryOptimizations) }}
          />

          <StepCard
            c={c}
            n={2}
            title="Allow background usage"
            done={manual.appInfo}
            body={
              'In App info, open Battery (or "App battery usage") and choose Unrestricted. On newer Android, also make ' +
              'sure "Allow background usage" is on. If it says Restricted, imports will be stopped even after step 1.'
            }
            action={{ label: 'Open App info', onPress: () => run(openAppDetails) }}
            confirm={{ checked: manual.appInfo, onToggle: () => markManual('appInfo', !manual.appInfo) }}
          />

          {(vendor.tip || vendor.slug) && (
            <StepCard
              c={c}
              n={3}
              title={`Extra step for ${vendor.name}`}
              done={manual.vendor}
              body={
                (vendor.tip ? `${vendor.tip}\n\n` : '') +
                `${vendor.name} adds its own app-killing on top of Android. dontkillmyapp.com has screenshots for each model.`
              }
              action={{ label: 'Open guide', onPress: () => openDontKillMyApp(vendor.slug) }}
              confirm={{ checked: manual.vendor, onToggle: () => markManual('vendor', !manual.vendor) }}
            />
          )}

          {busy && <ActivityIndicator color={c.accent} style={{ marginTop: 12 }} />}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

function StepCard({
  c,
  n,
  title,
  body,
  done,
  action,
  confirm,
}: {
  c: Colors;
  n: number;
  title: string;
  body: string;
  done: boolean;
  action?: { label: string; onPress: () => void };
  confirm?: { checked: boolean; onToggle: () => void };
}) {
  return (
    <View style={[styles.card, { backgroundColor: c.card, borderColor: done ? c.ok : c.border }]}>
      <View style={styles.row}>
        <View style={[styles.badge, { backgroundColor: done ? c.ok : c.accent }]}>
          <Text style={styles.badgeText}>{done ? '✓' : n}</Text>
        </View>
        <Text style={[styles.stepTitle, { color: c.text }]}>{title}</Text>
      </View>
      <Text style={[styles.stepBody, { color: c.muted }]}>{body}</Text>
      {action && (
        <Pressable
          onPress={action.onPress}
          style={({ pressed }) => [styles.button, { backgroundColor: c.accent, opacity: pressed ? 0.8 : 1 }]}
        >
          <Text style={styles.buttonText}>{action.label}</Text>
        </Pressable>
      )}
      {confirm && (
        <Pressable onPress={confirm.onToggle} style={styles.confirm} hitSlop={8}>
          <View style={[styles.checkbox, { borderColor: c.accent, backgroundColor: confirm.checked ? c.accent : 'transparent' }]}>
            {confirm.checked && <Text style={styles.checkMark}>✓</Text>}
          </View>
          <Text style={{ color: c.text }}>I've done this</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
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
  body: { padding: 12, gap: 12, paddingBottom: 40 },
  intro: { fontSize: 14, lineHeight: 20 },
  card: { borderRadius: 12, borderWidth: 1, padding: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  badge: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  badgeText: { color: '#fff', fontWeight: '700' },
  stepTitle: { fontSize: 16, fontWeight: '600', flex: 1 },
  stepBody: { marginTop: 8, fontSize: 14, lineHeight: 20 },
  button: { borderRadius: 8, paddingVertical: 11, alignItems: 'center', marginTop: 12 },
  buttonText: { color: '#fff', fontSize: 15, fontWeight: '600' },
  confirm: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12 },
  checkbox: { width: 22, height: 22, borderRadius: 4, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  checkMark: { color: '#fff', fontWeight: '700', fontSize: 13 },
});
