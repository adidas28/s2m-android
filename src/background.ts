// Android background-execution helpers. Everything here opens Android's own settings screens;
// the app never changes these settings itself.
import { Linking, Platform } from 'react-native';
import * as Application from 'expo-application';
import * as Battery from 'expo-battery';
import * as IntentLauncher from 'expo-intent-launcher';

const packageName = () => Application.applicationId ?? 'com.adirosenblum.socialtomealie';

/** true = exempt from battery optimization (Doze/App Standby won't pause imports). null = not Android / unknown. */
export async function isIgnoringBatteryOptimizations(): Promise<boolean | null> {
  if (Platform.OS !== 'android') return null;
  try {
    return !(await Battery.isBatteryOptimizationEnabledAsync());
  } catch {
    return null;
  }
}

/**
 * Shows Android's "Let app always run in background?" system dialog. Needs the
 * REQUEST_IGNORE_BATTERY_OPTIMIZATIONS permission (declared in app.json). Falls back to the
 * full battery-optimization list if a vendor ROM refuses the direct dialog.
 */
export async function requestIgnoreBatteryOptimizations(): Promise<void> {
  try {
    await IntentLauncher.startActivityAsync(IntentLauncher.ActivityAction.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, {
      data: `package:${packageName()}`,
    });
  } catch {
    await IntentLauncher.startActivityAsync(IntentLauncher.ActivityAction.IGNORE_BATTERY_OPTIMIZATION_SETTINGS);
  }
}

/** Opens this app's "App info" page, where Battery → Unrestricted / "Allow background usage" lives. */
export async function openAppDetails(): Promise<void> {
  try {
    await IntentLauncher.startActivityAsync(IntentLauncher.ActivityAction.APPLICATION_DETAILS_SETTINGS, {
      data: `package:${packageName()}`,
    });
  } catch {
    await Linking.openSettings();
  }
}

type VendorInfo = { name: string; slug: string | null; tip: string | null };

/** Phone makers whose ROMs kill background apps beyond stock Android, with the extra setting to change. */
export function vendorInfo(): VendorInfo {
  const consts = (Platform.constants ?? {}) as { Manufacturer?: string; Brand?: string };
  const raw = `${consts.Manufacturer ?? consts.Brand ?? ''}`.trim();
  const m = raw.toLowerCase();
  const name = raw ? raw.charAt(0).toUpperCase() + raw.slice(1) : 'your phone';

  if (m.includes('samsung'))
    return {
      name,
      slug: 'samsung',
      tip: 'Settings → Battery → Background usage limits → Never sleeping apps → add Social to Mealie. Make sure it is not under "Sleeping" or "Deep sleeping" apps.',
    };
  if (m.includes('xiaomi') || m.includes('redmi') || m.includes('poco'))
    return {
      name,
      slug: 'xiaomi',
      tip: 'App info → Autostart: on, and Battery saver → No restrictions. In Recents, long-press the app and tap the lock icon.',
    };
  if (m.includes('oneplus'))
    return { name, slug: 'oneplus', tip: 'App info → Battery → Unrestricted, and turn off "Optimise battery use" / Deep optimisation.' };
  if (m.includes('huawei') || m.includes('honor'))
    return { name, slug: 'huawei', tip: 'Settings → Battery → App launch → Social to Mealie → Manage manually, with all three toggles on.' };
  if (m.includes('oppo') || m.includes('realme'))
    return { name, slug: m.includes('realme') ? 'realme' : 'oppo', tip: 'App info → Battery usage → Allow background activity and Allow auto launch.' };
  if (m.includes('vivo')) return { name, slug: 'vivo', tip: 'Settings → Battery → Background power consumption → allow Social to Mealie.' };
  if (m.includes('motorola')) return { name, slug: 'motorola', tip: null };
  if (m.includes('sony')) return { name, slug: 'sony', tip: 'Turn off STAMINA mode, or add Social to Mealie to its exceptions.' };
  if (m.includes('asus')) return { name, slug: 'asus', tip: 'Mobile Manager → Auto-start Manager: allow Social to Mealie.' };
  if (m.includes('nokia') || m.includes('hmd')) return { name, slug: 'nokia', tip: null };
  if (m.includes('lenovo')) return { name, slug: 'lenovo', tip: null };
  if (m.includes('google')) return { name, slug: null, tip: null };
  return { name, slug: null, tip: null };
}

export function openDontKillMyApp(slug: string | null) {
  return Linking.openURL(`https://dontkillmyapp.com/${slug ?? ''}`);
}
