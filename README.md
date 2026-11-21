# Social to Mealie — mobile app

A small native app (Expo / React Native) that replaces the browser for your self-hosted
[Social To Mealie](https://github.com/GerardPolloRebozado/social-to-mealie) server.

- Appears in the phone's **Share** sheet: share a TikTok / Instagram / YouTube Shorts / Facebook / Pinterest
  link to **Social to Mealie** and the import starts immediately.
- Shows the same three-step progress as the web UI (download → transcribe → create recipe) by streaming the
  server's `/api/get-url` endpoint.
- Imports are queued, so you can share several links in a row; each runs one after another.
- Finished recipes show their image and name. Tap one to open it in Mealie.
- History is kept on the device (last 50). Failed imports have a **Retry** button.
- Optional default tags, plus an optional custom header (e.g. `Authorization: Basic …`) for a reverse proxy
  in front of the server. The header value is stored in the Android Keystore / iOS Keychain.
- Works with `http://` LAN addresses as well as `https://`.

It talks only to your Social To Mealie server. Your OpenAI and Mealie keys stay on the server.

## Android: get the APK

### Option A: GitHub Actions (no local tooling)

1. Push this folder to a GitHub repo (private is fine).
2. The **Build Android APK** workflow runs on every push to `main`, or you can start it from the Actions tab.
   Download the `social-to-mealie-apk` artifact, unzip it, and copy the APK to your phone.
3. Push a tag like `v1.0.0` to also get a GitHub Release with the APK attached.
4. On the phone, open the APK and allow "Install unknown apps" for your file manager or browser.

The first build takes about 15–20 minutes. After that, the Gradle cache shortens it.

**Signing:** by default the APK is signed with the Expo template's debug key. It is the same key on every
build, so each new APK installs over the old one. To use your own key, add these repository secrets and the
workflow re-signs the APK with them:

| Secret | Value |
| --- | --- |
| `ANDROID_KEYSTORE_BASE64` | `base64 -w0 release.jks` |
| `ANDROID_KEYSTORE_PASSWORD` | keystore password |
| `ANDROID_KEY_ALIAS` | key alias |
| `ANDROID_KEY_PASSWORD` | key password |

Create a keystore with
`keytool -genkeypair -v -keystore release.jks -alias stm -keyalg RSA -keysize 2048 -validity 10000`.
Changing the signing key means uninstalling the debug-signed build once.

### Option B: build locally

Requires Node 20+, JDK 17 and the Android SDK (Android Studio installs it).

```bash
npm ci
npx expo prebuild --platform android
cd android && ./gradlew assembleRelease
# -> android/app/build/outputs/apk/release/app-release.apk
```

To develop with a phone plugged in over USB, run `npx expo run:android`. Expo Go won't work, because the
share-intent module is native code.

## First run

1. Open the app. It starts on **Settings**.
2. Enter the same address you use in the browser, e.g. `http://192.168.1.20:4000` or
   `https://stm.example.com`.
3. Tap **Test connection**. It fetches `/manifest.webmanifest` and checks that the server is Social To Mealie.
4. Optionally set default tags. You can also turn off **Import shared links immediately** if you want to
   review each link first.
5. Tap **Allow running in background…** and follow the steps (see below).
6. Save. Now share a reel or TikTok to **Social to Mealie**.

## Background imports (Android)

Settings → **Background imports** shows whether Android may pause the app, and opens a walkthrough of
Android's own settings:

1. **Turn off battery optimization.** Opens the system "Let app always run in background?" prompt. The
   app reads the result, so this step ticks itself off. This uses the
   `REQUEST_IGNORE_BATTERY_OPTIMIZATIONS` permission. Google Play restricts that permission, but it's fine
   for a sideloaded app.
2. **Allow background usage.** Opens App info, where you set Battery to *Unrestricted* (and turn on "Allow
   background usage" on Android 14+). Android doesn't let apps read this setting, so you tick it yourself.
3. **Phone-maker extras.** Only shown on Samsung, Xiaomi, OnePlus, Huawei, Oppo/Realme, Vivo, Sony and
   similar phones. It gives the extra setting for that brand and a link to its dontkillmyapp.com page.

The status refreshes whenever you come back from Android settings.

## iOS (later)

The same codebase builds for iOS. `expo-share-intent` generates a Share Extension target and an App Group.

- On a Mac with Xcode: `npm ci && npx expo prebuild --platform ios && npx expo run:ios --device`.
  In Xcode, set your Development Team on **both** the app target and the `ShareExtension` target.
- Without a Mac: use EAS Build (`npx eas-cli@latest build -p ios`). See the expo-share-intent README for the
  single-extension-target note.
- Share extensions with App Groups normally need a paid Apple Developer account. Free provisioning won't
  sign them.

## Notes and limits

- The server cancels an import if the connection drops partway through. Switching back to Instagram while
  an import runs is usually fine, because Android keeps the app process alive for a while. If the OS kills
  the app mid-import, the job shows "Interrupted". Tap Retry. The Background imports walkthrough makes this
  much less likely.
- For image-only posts (no audio), "Transcribe" keeps spinning until the recipe step completes. The server
  never reports that step for those posts.
- Social To Mealie has no authentication of its own. If you expose it beyond your LAN, put it behind a
  reverse proxy with auth (or a VPN like Tailscale/WireGuard) and use the custom-header setting.

## Project layout

```
App.tsx            UI: import screen, queue/history, settings
src/api.ts         POST /api/get-url (SSE) client + connection test
src/sse.ts         chunk-safe Server-Sent Events parser
src/urls.ts        pulls links out of shared text ("Check out this reel! https://…")
src/storage.ts     settings (AsyncStorage + SecureStore) and history
src/background.ts  battery-optimization status + Android settings intents
src/BackgroundSetup.tsx  the "Run in background" walkthrough
app.json           share-intent, cleartext HTTP, bundle IDs
.github/workflows/android.yml   APK build
```

Bundle ID / package: `com.adirosenblum.socialtomealie`. Change it in `app.json` if you like.
