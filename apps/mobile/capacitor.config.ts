import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'app.vela.messenger',
  appName: 'Vela',
  webDir: '../web/dist',
  backgroundColor: '#0F172A',
  server: {
    androidScheme: 'https',
  },
  plugins: {
    SplashScreen: {
      backgroundColor: '#0F172A',
      launchShowDuration: 1500,
      launchAutoHide: true,
      showSpinner: false,
      androidScaleType: 'CENTER_CROP',
      splashFullScreen: true,
      splashImmersive: true,
    },
    StatusBar: {
      backgroundColor: '#1E3A8A',
      style: 'LIGHT',
      overlaysWebView: false,
    },
    Keyboard: {
      resize: 'body',
      resizeOnFullScreen: true,
    },
    PushNotifications: {
      presentationOptions: ['badge', 'sound', 'alert'],
    },
  },
};

export default config;

/*
 * Safe-area notes for Android / iOS WebViews:
 * - Ensure `apps/web/index.html` includes `viewport-fit=cover` in its viewport meta tag.
 * - Apply CSS insets on top headers and bottom tab bars / composers:
 *     padding-top: env(safe-area-inset-top);
 *     padding-bottom: env(safe-area-inset-bottom);
 *     padding-left: env(safe-area-inset-left);
 *     padding-right: env(safe-area-inset-right);
 */
