import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { store } from "./redux/store";
import { Provider } from "react-redux";
import { CacheProvider } from "@emotion/react";
import { createEmotionCache } from "./lib/emotionCache";
import { Buffer } from "buffer";
import process from "process";
import { initNative, isNative } from "./lib/native";
import { initErrorTracking } from "./lib/errorTracking";
import { onSessionEnded } from "./lib/sessionExpiry";
import { logout } from "./redux/authSlice";
import { showToast } from "./lib/toastStore";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient, configureQueryRuntime } from "./lib/queryClient";
import { validateConfig } from "./config";
import "react-loading-skeleton/dist/skeleton.css";

globalThis.Buffer = Buffer;
globalThis.process = process;

validateConfig();

// Safe-area insets, status bar, splash teardown, the Android back button
// and external-link routing. A no-op in a browser tab; see lib/native.js.
// Kicked off here rather than from a component so the first inset read is
// already in flight while React mounts; the splash screen covers whatever
// is left of that gap, and it hides itself once this has finished.
initNative();

configureQueryRuntime();

// Error reporting. A no-op unless this build has VITE_SENTRY_DSN, and
// otherwise loads the SDK in the background; see lib/errorTracking.js.
initErrorTracking();

// When the API says the session is over (cookie expired, ended by a password
// change elsewhere, account deleted), stop showing the user as signed in.
// ProtectedRoute then sends them to Login, which brings them back to the page
// they were on. See lib/sessionExpiry.js. The user check makes a burst of
// failing requests sign out once, not once per request.
onSessionEnded(() => {
  if (!store.getState().auth.user) return;
  store.dispatch(logout());
  showToast("Your session has ended. Please sign in again.", "info", 6000);
});

// Service worker — web only, never in the Capacitor build.
//
// Inside the APK the WebView already serves the bundle from local disk, so
// a service worker caches assets that were never fetched over a network and
// buys nothing. It also actively hurts: it would shadow those local assets
// with its own copy, so an app update could ship new code that the old
// cached shell keeps overriding, and the usual fix (clear site data) is not
// something an app user can reach.
//
// Registered here rather than through the plugin's injectRegister for
// exactly this reason — the injected version has no idea it is running
// natively. Failure is non-fatal by design: the app works without it, and
// registration is refused outright in some privacy modes and on insecure
// origins.
if (!isNative() && "serviceWorker" in navigator) {
  import("virtual:pwa-register")
    .then(({ registerSW }) => registerSW({ immediate: true }))
    .catch((err) => console.warn("Service worker registration skipped:", err));
}

// Same cache `key` the server rendered with, so Emotion treats the <style>
// tag entry-server.jsx extracted into <head> as already inserted rather than
// regenerating it — see lib/emotionCache.js.
const clientEmotionCache = createEmotionCache();

const rootElement = document.getElementById("root");
const appElement = (
  <React.StrictMode>
    <CacheProvider value={clientEmotionCache}>
      <Provider store={store}>
        <QueryClientProvider client={queryClient}>
          <App />
        </QueryClientProvider>
      </Provider>
    </CacheProvider>
  </React.StrictMode>
);

if (rootElement.hasChildNodes()) {
  ReactDOM.hydrateRoot(rootElement, appElement);
} else {
  ReactDOM.createRoot(rootElement).render(appElement);
}
