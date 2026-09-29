import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.wrhseglobal.app",
  appName: "WRHSE",
  webDir: "dist",

  // Pinned even though https is the default: the scheme is part of the
  // WebView origin, and changing it would lose all stored localStorage data
  // (wallet, cart).
  server: {
    androidScheme: "https",
  },

  android: {
    // Behind the WebView; only seen before first paint and in overscroll, so
    // match the app's white background.
    backgroundColor: "#ffffff",
    // Pinch-zoom on an app that isn't a document viewer is an accident,
    // not a feature.
    zoomEnabled: false,
    // Chrome DevTools' remote inspector attaching to a shipped release APK
    // is not something users should be able to do.
    webContentsDebuggingEnabled: false,
    // The bundle uses syntax (optional chaining, ??) that fails to parse
    // below Chrome 80. At 80 Capacitor shows its "update WebView" screen
    // instead of a blank app.
    minWebViewVersion: 80,
  },

  plugins: {
    SplashScreen: {
      // Fallback only: native.js hides the splash on first paint. This stops a
      // broken build sitting on the splash forever.
      launchAutoHide: true,
      launchShowDuration: 3000,
      launchFadeOutDuration: 200,
      backgroundColor: "#ffffff",
      androidSplashResourceName: "splash",
      androidScaleType: "CENTER_CROP",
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
      style: "LIGHT",
      backgroundColor: "#00000000",
    },
    Keyboard: {
      // Off: Capacitor 8's Keyboard plugin doesn't resize on Android and
      // adjustResize does nothing edge-to-edge, so SafeAreaPlugin.kt resizes
      // from the IME inset. The plugin is kept for its show/hide events.
      resizeOnFullScreen: false,
    },
  },
};

export default config;
