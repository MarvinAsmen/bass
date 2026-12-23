# Sprig

A small habit tracker for web, iOS and Android. Sample data only, no backend.
All colours come from one [BASS](.claude/skills/bass/SKILL.md) theme with three modes: light, dark and colour-blind.

```
theme/bass.theme.json   the colours, for all three apps
shared/                 texts, sample data and icon paths, for all three apps
apps/web                React, Vite, Tailwind v4
apps/ios                SwiftUI
apps/android            Jetpack Compose
```

## Change the theme

1. Edit `theme/bass.theme.json`. Each mode lists its surfaces (`bg`), and for each surface the text, border and button colours that apply on it.
2. Run `npm run theme`. It checks the colours and writes the files for all three apps. Rebuild the native apps afterwards.

`npm run theme:check` only checks. `npm run lint:colors` looks for colours outside the theme in all three apps.
Do not edit `apps/web/src/bass`, `apps/ios/Sprig/Generated` or `apps/android/app/src/main/java/app/sprig/bass`: they are overwritten.

To add a mode, add it under `modes` in the theme and under `themes` in `shared/content.json`, and to the list in `apps/web/index.html`.
If it is a dark mode, give it `"$scheme": "dark"` in the theme.

## Run

Needs Node, Xcode 26 and the Android SDK (platform 37) with JDK 17.

**Web**

```sh
npm install
npm run web
```

**iOS**: open `apps/ios/Sprig.xcodeproj` and press Run, or:

```sh
xcodebuild -project apps/ios/Sprig.xcodeproj -scheme Sprig \
  -destination 'platform=iOS Simulator,name=iPhone 17' -derivedDataPath apps/ios/build build
xcrun simctl boot "iPhone 17"; open -a Simulator
xcrun simctl install "iPhone 17" apps/ios/build/Build/Products/Debug-iphonesimulator/Sprig.app
xcrun simctl launch "iPhone 17" app.sprig.demo
```

**Android**: open `apps/android` in Android Studio, or, with a device or emulator running:

```sh
cd apps/android
echo "sdk.dir=$HOME/Library/Android/sdk" > local.properties
./gradlew installDebug
```

## Open a certain screen

Useful for screenshots. Themes: `light`, `dark`, `colorblind`. Tabs: `today`, `progress`, `new`.

- Web: `http://localhost:5173/?theme=dark&tab=progress`
- iOS: `xcrun simctl launch "iPhone 17" app.sprig.demo -theme dark -tab progress` (the switcher has no effect when `-theme` is given)
- Android: `adb shell am start -n app.sprig.demo/app.sprig.MainActivity --es theme dark --es tab progress`
