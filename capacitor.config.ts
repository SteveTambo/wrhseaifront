import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.habixgroup.wrhse',
  appName: 'WRHSE',
  webDir: 'dist',

  // Explicit rather than implied. `https` is already Capacitor's Android
  // default, but it's worth pinning: the scheme is part of the WebView's
  // origin, so changing it later would orphan every localStorage key the
  // app has written (the wallet address / provider id in
  // walletProviders.js, redux-persist's cart) as if a different site had
  // written them.
  server: {
    androidScheme: 'https',
  },

  android: {
    // The window behind the WebView. Only ever visible for the instant
    // between the splash screen tearing down and the first web paint, and
    // in the overscroll gutter -- white matches the app's own background,
    // so neither reads as a flash of "something else".
    backgroundColor: '#ffffff',
    // Pinch-zoom on an app that isn't a document viewer is an accident,
    // not a feature.
    zoomEnabled: false,
    // Chrome DevTools' remote inspector attaching to a shipped release APK
    // is not something users should be able to do.
    webContentsDebuggingEnabled: false,
    // Capacitor's own floor is 60, which is far below what this bundle
    // actually needs: the source is full of optional chaining and nullish
    // coalescing, and Vite doesn't transpile those at its default target,
    // so anything under Chrome 80 fails at parse time. Left at 60, that
    // surfaces as a permanently blank white app; at 80, Capacitor shows
    // its "update Android System WebView" screen instead, which at least
    // tells the user what to do.
    minWebViewVersion: 80,
  },

  plugins: {
    SplashScreen: {
      // Belt and braces: native.js hides the splash as soon as React has
      // actually painted (usually well under a second), so this duration is
      // only the ceiling for the case where the bundle never boots at all
      // -- without it a broken build would sit on the splash forever.
      launchAutoHide: true,
      launchShowDuration: 3000,
      launchFadeOutDuration: 200,
      backgroundColor: '#ffffff',
      androidSplashResourceName: 'splash',
      androidScaleType: 'CENTER_CROP',
      showSpinner: false,
      splashFullScreen: true,
      splashImmersive: false,
    },
    StatusBar: {
      // The app paints its own background under the status bar (see
      // SafeAreaPlugin.kt + the --sat inset variable), so the bar itself
      // must stay transparent and non-reserving.
      overlaysWebView: true,
      // "LIGHT" here means a light *bar* -> dark icons, which is what a
      // white app chrome needs. (The plugin's "DARK" is the inverse.)
      style: 'LIGHT',
      backgroundColor: '#00000000',
    },
    Keyboard: {
      // Capacitor 8's Android Keyboard plugin no longer implements resize
      // modes itself (setResizeMode is `unimplemented`), and the usual
      // android:windowSoftInputMode="adjustResize" does nothing once the
      // window is laid out edge-to-edge. SafeAreaPlugin.kt does the resize
      // instead, from the real IME inset. This flag is left off for that
      // reason -- the plugin is here for its show/hide *events* only.
      resizeOnFullScreen: false,
    },
  },
};

export default config;
