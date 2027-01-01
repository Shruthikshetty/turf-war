# Building `turf-war` (`TURF.IO`)

Because this app uses native UDP sockets (`react-native-udp`) and `expo-network` for local hotspot multiplayer, **UDP features require a Development Build or Release APK** (they will not run inside Expo Go).

> Solo vs Bot, Lobby, and Character Select still work in Expo Go.

---

## Prerequisites (Windows)

- **Java JDK 17** (`JAVA_HOME` set)
- **Android SDK** (`ANDROID_HOME` set, `adb` available)
- USB debugging enabled on your Android phone
- **Windows Long Paths enabled** + **CMake `3.31.6` or newer** (official Expo fix for Ninja's 260-character path limit — see below)

---

## One-Time Windows Setup (Fixes `Filename longer than 260 characters`)

React Native's New Architecture compiles deep C++ paths inside `android/app/.cxx`. On Windows, both steps below are required:

### 1. Enable Long Paths in Windows

Open **Command Prompt (Run as administrator)** and run:

```cmd
reg add "HKLM\SYSTEM\CurrentControlSet\Control\FileSystem" /v LongPathsEnabled /t REG_DWORD /d 1 /f
```

Then **restart your PC**.

### 2. Install CMake `3.31.6`+ (Includes Ninja 1.12+)

Older Android SDK CMake (e.g. `3.22.1`) bundles Ninja `1.10.2`, which still enforces 260 characters even when Windows Long Paths is enabled.

- **Android Studio:** Settings → **Languages & Frameworks** → **Android SDK** → **SDK Tools** → update **CMake** (or check **Show Package Details** and install `3.31.6` or newer) → **Apply** → **OK**.
- **Select CMake `3.31.6` in your user-level Gradle init script** (do not pin it in `app.json`, which also affects Linux EAS builds where `3.31.6` is not installed). Create or update `%USERPROFILE%\.gradle\init.gradle`:

```groovy
allprojects {
    afterEvaluate { project ->
        if (project.hasProperty("android")) {
            def androidExt = project.extensions.findByName("android")
            if (androidExt?.hasProperty("externalNativeBuild")) {
                androidExt.externalNativeBuild.cmake.version = "3.31.6"
            }
        }
    }
}
```

_(Alternative without modifying Windows settings: move the project folder closer to the drive root, e.g. `C:\tw`.)_

---

## 1. Install Native Packages & Generate `android/` (One-Time / When Native Deps Change)

```cmd
npx @expo/agent-cli install react-native-udp expo-network
npx expo prebuild --platform android
```

---

## 2. Local Debug Dev Build (With Fast Refresh / Metro)

Use this while actively developing. The app loads JS from Metro (`npx expo start --dev-client`).

```cmd
# Quickest way to build & install on your connected Android phone
npx expo run:android --device
```

Or build the APK directly using the npm script:

```cmd
npm run android:debug
```

APK output:

```text
android\app\build\outputs\apk\debug\app-debug.apk
```

Start Metro for daily JS/UI edits (no rebuild needed unless native deps change):

```cmd
npx expo start --dev-client
```

---

## 3. Standalone Offline Release APK (No Metro Needed — Best for 2-Phone Hotspot Testing)

Bundles all JS right inside the APK so it opens on any phone without a laptop or Metro server.

```cmd
npm run android:release
```

APK output:

```text
android\app\build\outputs\apk\release\app-release.apk
```

---

## 4. Install the APK on a Connected Phone

```cmd
# Debug dev build
npm run android:install:debug

# Release standalone build
npm run android:install:release
```

For a second phone, either plug it in via USB and run the same `adb install` command, or copy the `.apk` file over and install it manually.

---

## 5. Cloud Build Option (EAS)

If you prefer building in the cloud (or need an iOS build from Windows):

```cmd
npx eas-cli@latest login

# Dev build (needs Metro)
npx eas-cli@latest build --profile development --platform android

# Standalone release APK (configured as buildType: apk in eas.json)
npx eas-cli@latest build --profile production --platform android
```

---

## Troubleshooting

- **`Filename longer than 260 characters`**: Confirm `LongPathsEnabled` is `0x1` (after a PC restart), confirm CMake `3.31.6+` is installed in Android Studio, delete `android\app\.cxx`, and rebuild:
  ```cmd
  reg query "HKLM\SYSTEM\CurrentControlSet\Control\FileSystem" /v LongPathsEnabled
  rmdir /s /q android\app\.cxx
  npx expo run:android --device
  ```
- **iOS UDP broadcast room discovery**: Physical iOS devices require Apple's `com.apple.developer.networking.multicast` entitlement approval and matching provisioning profile to send UDP broadcasts to `255.255.255.255`. It is intentionally omitted from `app.json` so builds do not fail without approval; manual IP entry works without it.
- **Gradle cache location (Windows)**: `C:\Users\<user>\.gradle\wrapper\dists\`
