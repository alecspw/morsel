# Building the Morsel app

The app is an Expo (React Native) project. It runs on web, Android and iOS.

## Identifiers: change these first

`app.json` ships with a placeholder id, `app.morsel.tracker`, for both `ios.bundleIdentifier` and
`android.package`. **Change it to your own reverse-domain id** before building for a device or a store.
Two installs with the same id on one device replace each other.

## Expo Go versus a dev build

| Feature | Web | Expo Go | Dev / preview build |
| --- | --- | --- | --- |
| Diary, recipes, planner, fasting, households, import/export | yes | yes | yes |
| Offline cache and write queue | yes | yes | yes |
| Camera (barcode scan, recipe photos) | library only | yes | yes |
| Pedometer steps | no | yes | yes |
| Health Connect (Android) / HealthKit (iOS) sync | no | **no** | yes |
| Local notifications | no | limited | yes |

Health sync needs native modules (`react-native-health-connect`, `@kingstinct/react-native-healthkit`)
that Expo Go does not contain. In Expo Go and on web the toggle in Profile is disabled and the app
works normally without it.

## Run in Expo Go or on the web

```sh
npm install
npx expo start            # scan the QR code with Expo Go
npx expo start --web
```

## Cloud builds with EAS

```sh
npm install -g eas-cli
eas login
eas build -p android --profile preview      # installable APK for testing
eas build -p android --profile development  # dev client (hot reload, health APIs)
eas build -p ios --profile development      # needs an Apple developer account
eas build --profile production              # store-ready bundles
```

Profiles are in `eas.json`: `development` (dev client, internal), `preview` (APK, internal), `production`.

## Local builds

Needs Android Studio (SDK 34+) or Xcode.

```sh
npx expo run:android
npx expo run:ios      # macOS only
```

These generate the native projects, applying the config plugins in `app.json`.

## Health integration notes

- Android uses Health Connect. The device needs the Health Connect app (built in from Android 14).
  Permissions requested: read steps, read and write weight. `minSdkVersion` is 26.
- iOS uses HealthKit through `@kingstinct/react-native-healthkit` (permission texts are set in `app.json`).
  HealthKit does not work in the simulator for all data types; test on a device.
- `react-native-health-connect` is pinned to 5.x because 6.x requires React Native 0.89 or newer.

## Server URL

The login screen asks for your server address. For a phone, use the LAN or public HTTPS address of your
Morsel server, not `localhost`.

## Home-screen widgets

Android: two widgets ("Calories left" and "Fasting") are provided by `react-native-android-widget`
(config plugin entry in `app.json`, entry file `index.js`, UI in `src/widgets/`). They need a dev or
release build (`npx expo prebuild` / EAS), not Expo Go or web. The app pushes numbers through
`updateWidgets()` in `src/lib/widgets.ts`; mount `<WidgetSync />` (src/components/WidgetSync.tsx) inside
the session provider to refresh them every 5 minutes and when the app returns to the foreground.

iOS: not implemented yet. A WidgetKit extension (for example with `@bacons/apple-targets`) reading a
shared App Group UserDefaults value written from the app is the planned follow-up; the snapshot shape in
`src/lib/widgets.ts` is what it should consume.
