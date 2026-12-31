# Vela Mobile (Capacitor — Android & iOS)

Wraps the built **Vela** web app (`../web/dist`) into native Android and iOS projects using Capacitor.

## Configuration

- `appId`: `app.vela.messenger`
- `appName`: `Vela`
- `webDir`: `../web/dist`
- Splash Screen background: `#0F172A`
- Status Bar background: `#1E3A8A` (`LIGHT` icons, `overlaysWebView: false`)
- Keyboard resize: `body` (`resizeOnFullScreen: true`)

## Included Capacitor Plugins

- `@capacitor/core` & `@capacitor/cli`
- `@capacitor/android` & `@capacitor/ios`
- `@capacitor/status-bar`
- `@capacitor/splash-screen`
- `@capacitor/haptics`
- `@capacitor/camera`
- `@capacitor/push-notifications`

## Setup & Build Commands

> **Environment Note:** This local Windows machine does not have Java / Android SDK installed for Android native builds, and iOS native builds require macOS with Xcode. You can still install JS dependencies and generate/sync platform projects on a properly equipped machine (or CI runner).

1. Build the web app first (from `d:\vela`):

   ```bash
   npm run build:web
   ```

2. From `d:\vela\apps\mobile`, add the native platforms (one-time per platform):

   ```bash
   npx cap add android
   npx cap add ios
   ```

3. Copy web assets and sync native plugins whenever `apps/web/dist` or plugins change:

   ```bash
   npx cap sync
   ```

4. Open in the native IDE to build, sign, and run on an emulator/device:

   ```bash
   npx cap open android   # Requires Android Studio + JDK + Android SDK
   npx cap open ios       # Requires macOS + Xcode + CocoaPods
   ```

5. Check environment readiness:

   ```bash
   npx cap doctor
   ```

## Safe-Area Notes

- Ensure `apps/web/index.html` includes `viewport-fit=cover`:
  ```html
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
  ```
- Guard fixed headers, bottom tab bars, and chat composers with CSS safe-area insets:
  ```css
  padding-top: env(safe-area-inset-top);
  padding-bottom: env(safe-area-inset-bottom);
  padding-left: env(safe-area-inset-left);
  padding-right: env(safe-area-inset-right);
  ```
