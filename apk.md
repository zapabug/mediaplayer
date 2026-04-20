# Building the Android APK (Capacitor)

## Prerequisites

- Android SDK at `$HOME/Android/Sdk`
- Java at `/home/jq/android-studio/jbr`

## One-liner build

Run from the project root `/home/jq/dev/mediaplayer`:

```bash
npm run build:apk && npx cap sync android && cd android && JAVA_HOME=/home/jq/android-studio/jbr ANDROID_HOME=$HOME/Android/Sdk ./gradlew assembleDebug && cd ..
```

## Output

```
android/app/build/outputs/apk/debug/app-debug.apk
```

## Install to TV via ADB

```bash
$HOME/Android/Sdk/platform-tools/adb install -r android/app/build/outputs/apk/debug/app-debug.apk
```

## Notes

- `npm run build:apk` sets `BUILD_TARGET=apk` so Vite uses `base: './'` instead of `/mediaplayer/` (required for Capacitor asset loading)
- `npm run build` (no `:apk`) is for GitHub Pages — uses `base: '/mediaplayer/'`
- Kotlin stdlib conflict fixed in `android/build.gradle` via `resolutionStrategy`
