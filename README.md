# Social to Mealie: mobile app

A small native app for your self-hosted
[Social To Mealie](https://github.com/GerardPolloRebozado/social-to-mealie) server. You use it instead of the
browser. Share a TikTok, Instagram, YouTube Shorts, Facebook or Pinterest post to the app, and the recipe
appears in Mealie.

![The app's main screens: import queue, settings, background walkthrough, and dark mode](docs/screenshots/overview.png)

<sub>Screenshots use sample data. On a phone the app uses the system font, Android-style switches and
spinners, and the status bar shows above the title.</sub>

**Contents:** [Features](#features) · [Requirements](#requirements) · [Installation](#installation-android) ·
[First-time setup](#first-time-setup) · [Using the app](#using-the-app) ·
[Background imports](#keeping-imports-running-in-the-background) · [Troubleshooting](#troubleshooting) ·
[Building the APK](#building-the-apk) · [iOS](#ios-later)

---

## Features

- **Share-to-import.** The app appears in Android's Share sheet as **Social to Mealie**. Share a post to it,
  and the import starts right away.
- **Live progress.** Each import shows the same three steps as the web page: *Download*, *Transcribe* and
  *Create recipe*.
- **Queue.** Share several links in a row. They run one at a time, in the order you shared them.
- **Results.** A finished import shows the recipe's picture, name and description. Tap it to open the recipe in
  Mealie.
- **History and retry.** The last 50 imports are kept on the phone. Failed imports show the server's error and
  a **Retry** button.
- **Paste links too.** Paste one or more links into the box and tap **Import recipe**.
- **Default tags** are added to every import, and you can change them for a single import.
- **Review mode** (optional). Shared links are filled in for you to check, instead of starting right away.
- **Reverse-proxy login.** A custom header, such as `Authorization: Basic …`, for a proxy in front of the
  server. It's stored in the phone's secure keystore.
- **Background walkthrough.** Step-by-step help with Android's battery settings, so imports keep running while
  you're back in Instagram or TikTok.
- **Works on your network.** Both `https://` addresses and plain `http://` home-network addresses work.
- **Dark mode** follows your phone's setting.

The app talks only to your Social To Mealie server. Your OpenAI key and Mealie API token stay on the server.

## Requirements

- A running Social To Mealie server (the Docker container) that your phone can reach. It can be on your home
  Wi-Fi, through a VPN such as Tailscale or WireGuard, or behind a reverse proxy.
- An Android phone running Android 7.0 or later. A 64-bit ARM phone, which is any phone from the last several
  years, is needed for the default build.

## Installation (Android)

The app isn't on Google Play. You install the APK file directly, which Android calls *sideloading*.

### Step 1: Get the APK

Pick whichever is easiest:

- **From GitHub Releases (easiest on the phone).** Every build publishes a Release. In the phone's browser,
  open [the latest release](https://github.com/adidas28/s2m-android/releases/latest) and tap
  `social-to-mealie-<version>-build<N>.apk` to download it.
- **From a GitHub Actions run.** Open **Actions → Build Android APK →** the latest run. Download the
  `social-to-mealie-apk` artifact. It arrives as a `.zip`, so unzip it and copy the `.apk` to the phone with
  USB, Google Drive, email or similar.
- **From a computer with `adb`.** Turn on *USB debugging* in the phone's Developer options and plug the phone
  in. Run `adb install -r social-to-mealie-1.0.0.apk`, then skip to [First-time setup](#first-time-setup).

### Step 2: Install it on the phone

1. Open the downloaded APK, either from the browser's download notification or from the **Files** /
   **My Files** app.
2. Android says it isn't allowed to install unknown apps from this source. Tap **Settings**, turn on
   **Allow from this source**, then go back.
   *(On Samsung this appears as "Install unknown apps". You only need to allow it once for each app you
   install from, e.g. Chrome or My Files.)*
3. Tap **Install**.
4. Google Play Protect may warn that it doesn't recognise the app. That's expected for an app you built
   yourself. Tap **More details → Install anyway**. If it offers to send the app for a security scan, you
   can decline.
5. Tap **Open**, or find **Social to Mealie** in your app drawer.

You can turn **Allow from this source** off again afterwards. The app stays installed.

### Updating

Install the newer APK the same way. It installs over the old version and keeps your settings and history. This
works as long as every APK is signed with the same key, which the default build is. See
[Signing](#signing).

### Uninstalling

Long-press the app icon, then **App info → Uninstall**. Uninstalling removes the settings and history stored
on the phone. Recipes already in Mealie are not affected.

## First-time setup

<img src="docs/screenshots/settings-light.png" width="260" align="right" alt="Settings screen">

The first time you open the app, it starts on **Settings**.

1. **Social To Mealie server URL:** enter the address you use in the browser, for example
   `http://192.168.1.20:4000` or `https://stm.example.com`. If you leave out `http://` or `https://`, the
   app adds `https://`.
2. Tap **Test connection.** "Connected to Social To Mealie" means you're done with this part. If not, see
   [Troubleshooting](#troubleshooting).
3. **Default tags** *(optional):* tags added to every import, separated by commas.
4. **Import shared links immediately:** leave this on for one-tap imports. Turn it off if you'd rather
   check each link before it starts.
5. **Reverse proxy auth** *(optional):* only needed if a proxy in front of the server requires a header.
   Fill in the header name and value, then tap **Test connection** again.
6. Tap **Allow running in background…** and follow the steps. This takes about a minute and is described
   [below](#keeping-imports-running-in-the-background).
7. Tap **Save.**

You can come back to Settings at any time from the **Settings** link in the top-right corner.

<br clear="right">

## Using the app

### Import from Instagram, TikTok, YouTube, Facebook or Pinterest

1. In the other app, open the post and tap its **Share** button. Some apps label it with an arrow or a paper
   plane.
2. Choose **Social to Mealie** from the Share sheet. If it isn't in the first row, tap **More**. You can
   long-press it there to pin it to the top.
3. Social to Mealie opens and the import starts. You can switch straight back to the other app and share more
   links while this one runs. They're added to the queue.

Some apps share a whole sentence, like "Check out this reel! https://…". That's fine, because the app picks
out the link. If an app only offers **Copy link**, use the paste method below.

### Import by pasting a link

On the main screen, paste one or more links into the box at the top. Put each link on its own line, or
separate them with spaces or commas. Adjust the tags for this import if you like, then tap **Import recipe**.

### Follow an import

<img src="docs/screenshots/import-light.png" width="260" align="right" alt="Import screen with progress">

Each import is a card in the list under **Imports**, with the newest at the top.

- **Waiting…** means the import is in the queue behind another one.
- **Download → Transcribe → Create recipe:** a spinner marks the step in progress and ✓ marks a finished
  one. A full import usually takes one to two minutes, depending on the video's length and your AI provider.
  For photo posts with no audio, *Transcribe* keeps spinning until the recipe is created, because the server
  has nothing to transcribe.
- **Finished:** the card shows the recipe's picture, name and description. Tap it, or **Open in Mealie ›**,
  to open the recipe.
- **Failed:** the card shows the server's error in red. Tap **Retry** to run it again, or **Remove** to
  dismiss it.

**Clear finished** removes every finished and failed card, and leaves any imports still running. Removing a
card here doesn't delete the recipe from Mealie.

<br clear="right">

## Keeping imports running in the background

<img src="docs/screenshots/background-light.png" width="260" align="right" alt="Run in background walkthrough">

An import keeps a connection open to your server until it finishes. If Android's battery saver pauses or
closes the app partway through, the server stops the import, and the card later shows **Interrupted**. Android
is especially likely to do this while you're back in Instagram or TikTok. The walkthrough in
**Settings → Background imports → Allow running in background…** prevents most of these interruptions:

1. **Turn off battery optimization.** Tap **Open Android prompt**. Android asks *"Let app always run in
   background?"*, and you tap **Allow**. The step turns green automatically when you return.
2. **Allow background usage.** Tap **Open App info**, open **Battery** (or **App battery usage**), and choose
   **Unrestricted**. On Android 14 and later, also make sure **Allow background usage** is on. Android
   doesn't let apps read this setting, so tick **I've done this** yourself.
3. **Extra step for your phone's maker.** This only appears on brands that add their own app-killing, such as
   Samsung, Xiaomi, OnePlus, Huawei/Honor, Oppo/Realme, Vivo, Sony and Asus. It tells you which extra setting
   to change, and **Open guide** opens that brand's page on [dontkillmyapp.com](https://dontkillmyapp.com)
   with screenshots.

Back in Settings, the status line reads **Allowed to run in the background** once steps 1 and 2 are done. You
can undo all of this at any time from the app's App info page.

These settings make interruptions much rarer, but Android can still close the app if the phone is very low on
memory. If that happens, tap **Retry**.

<br clear="right">

## Troubleshooting

| Problem | What to try |
| --- | --- |
| **Test connection** fails with a network error | Open the same address in the phone's browser. If that fails too, the phone can't reach the server: check you're on the same Wi-Fi, or that your VPN is connected. A local address like `192.168.x.x` won't work over mobile data. |
| *"Reached a server, but it does not look like Social To Mealie"* | Usually a login page from a reverse proxy or SSO. Fill in **Reverse proxy auth** with a header your proxy accepts, or open up the `/api/get-url` and `/manifest.webmanifest` paths for your LAN or VPN. |
| HTTPS with a self-signed certificate fails | Android apps don't trust self-signed certificates or certificates installed by the user. Use a real certificate, such as Let's Encrypt through your reverse proxy, or use the plain `http://` LAN address. |
| **Social to Mealie** isn't in the Share sheet | Tap **More** in the Share sheet. If the app only offers *Copy link*, paste the link into the app instead. Reinstalling isn't needed. |
| Imports show **Interrupted** | Complete the [background walkthrough](#keeping-imports-running-in-the-background), then tap **Retry**. |
| *"Could not extract any media…"* or a `BAD_RECIPE` error | This comes from the server, not the app. The post may be private or region-locked, or `yt-dlp` may need updating. Restarting the container fetches the latest `yt-dlp`. Check `docker logs social-to-mealie`. |
| Recipe picture doesn't load | Your phone can't reach the Mealie URL the server reports. Set `EXTERNAL_MEALIE_URL` on the server to an address the phone can reach. |

## Building the APK

### With GitHub Actions (no local tools needed)

1. Push this folder to a GitHub repo. A private repo is fine.
2. The **Build Android APK** workflow runs on every push to `main`. You can also start it by hand from the
   **Actions** tab (**Run workflow**).
3. Each run publishes a GitHub Release named `v<version>-build.<run number>`, with the APK attached, and marks
   it **Latest**. So `https://github.com/<you>/<repo>/releases/latest` always has the newest APK. The APK is
   also uploaded as a `social-to-mealie-apk` artifact on the run.
4. For a release with a cleaner name, push a tag such as `v1.1.0`. That run uses the tag as the release name.

A build takes about 15–20 minutes. To change the version shown in the release and APK name, edit `version` in
`app.json`. Each build automatically gets a higher internal Android version number (`versionCode`), so a newer
APK always installs as an update.

### Signing

By default the APK is signed with the debug key that comes with Expo's project template. Every build uses that
same key, so updates install over each other. To sign with your own key instead, create a keystore:

```bash
keytool -genkeypair -v -keystore release.jks -alias stm -keyalg RSA -keysize 2048 -validity 10000
```

Then add these repository secrets. The workflow re-signs the APK when they're present:

| Secret | Value |
| --- | --- |
| `ANDROID_KEYSTORE_BASE64` | output of `base64 -w0 release.jks` |
| `ANDROID_KEYSTORE_PASSWORD` | keystore password |
| `ANDROID_KEY_ALIAS` | key alias (`stm` above) |
| `ANDROID_KEY_PASSWORD` | key password |

Switching from the debug key to your own means uninstalling the old build once, which clears the app's
settings and history.

### Locally

You'll need Node 20+, JDK 17 and the Android SDK, which Android Studio installs.

```bash
npm ci
npx expo prebuild --platform android
cd android && ./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a
# -> android/app/build/outputs/apk/release/app-release.apk
```

To develop against a phone connected over USB, run `npx expo run:android`. Expo Go won't work, because the
share-sheet module is native code.

## iOS (later)

The same code builds for iPhone. The share module generates an iOS Share Extension and an App Group.

- **On a Mac with Xcode:** run `npm ci && npx expo prebuild --platform ios && npx expo run:ios --device`. In
  Xcode, set your Development Team on **both** the app target and the `ShareExtension` target.
- **Without a Mac:** use Expo's cloud build, `npx eas-cli@latest build -p ios`. See the
  [expo-share-intent README](https://github.com/achorein/expo-share-intent) for its note about having a
  single extension target.
- Share extensions that use App Groups normally need a paid Apple Developer account. A free account can't sign
  them.
- The background walkthrough is Android-only and doesn't appear on iOS.

## Notes and limits

- Imports run one at a time, the same as the web page.
- Social To Mealie has no login of its own. If you expose it beyond your home network, put it behind a reverse
  proxy with authentication, or reach it over a VPN.
- The app needs the `REQUEST_IGNORE_BATTERY_OPTIMIZATIONS` permission for the background prompt. Google Play
  restricts that permission, but it isn't a problem for an APK you install yourself.

## Project layout

```
App.tsx                  main screen: import box, queue/history, settings
src/api.ts               POST /api/get-url (streamed progress) + connection test
src/sse.ts               chunk-safe parser for the server's progress stream
src/urls.ts              pulls links out of shared text
src/storage.ts           settings (AsyncStorage + SecureStore) and history
src/background.ts        battery-optimization status + Android settings shortcuts
src/BackgroundSetup.tsx  the "Run in background" walkthrough
app.json                 app name, package ID, share-sheet and HTTP settings
docs/screenshots/        images used in this README
.github/workflows/android.yml   APK build
```

Package ID: `com.adirosenblum.socialtomealie`. Change it in `app.json` if you like. Changing it makes Android
treat the app as a new app.
