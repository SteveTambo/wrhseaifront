/// <reference types="vite-plugin-pwa/client" />

import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { store, persistor } from "./redux/store";
import { restoreHandedOffCart } from "./lib/cartHandoff";
import { Provider } from "react-redux";
import { CacheProvider } from "@emotion/react";
import { ThemeProvider } from "@mui/material/styles";
import { muiTheme } from "./lib/muiTheme";
import { createEmotionCache } from "./lib/emotionCache";
import { initNative, isNative } from "./lib/native";
import { initErrorTracking } from "./lib/errorTracking";
import { onSessionEnded } from "./lib/sessionExpiry";
import { logout } from "./redux/authSlice";
import { showToast } from "./lib/toastStore";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient, configureQueryRuntime } from "./lib/queryClient";
import { validateConfig } from "./config";
import "react-loading-skeleton/dist/skeleton.css";
import { onRecoverableError } from "./lib/hydrationErrors";
import i18n, { preloadSavedLanguage } from "./i18n";
import { installPreloadErrorRecovery } from "./lib/lazyRoute";
import { startScriptIntegrityMonitor } from "./lib/scriptIntegrity";

validateConfig();
installPreloadErrorRecovery();
startScriptIntegrityMonitor();

// The homepage slider needs the live advertisements; ask for them now rather
// than after React has hydrated (lib/carouselPrefetch.js).
if (window.location.pathname === "/") {
  void import("./lib/carouselPrefetch")
    .then(({ startCarouselPrefetch }) => startCarouselPrefetch())
    .catch((error) =>
      console.warn("Homepage carousel prefetch skipped:", error),
    );
}

// A saved Portuguese choice can only be applied after hydration (the server
// and the first client render are English), so fetch its messages now rather
// than after hydration, to shorten the English-to-Portuguese swap.
preloadSavedLanguage();

// Native setup (lib/native.js); a no-op in the browser. Started before
// React mounts so the first inset read is already under way.
initNative();

configureQueryRuntime();

// Error reporting. A no-op unless this build has VITE_SENTRY_DSN, and
// otherwise loads the SDK in the background; see lib/errorTracking.js.
initErrorTracking();

// Keep performance observers off the entry bundle and first paint.
const initCoreWebVitalsWhenIdle = () => {
  const initialize = () =>
    void import("./lib/coreWebVitals")
      .then(({ initCoreWebVitals }) => initCoreWebVitals())
      .catch((error) =>
        console.warn("Core Web Vitals monitoring unavailable:", error),
      );
  if (typeof window.requestIdleCallback === "function") {
    window.requestIdleCallback(initialize, { timeout: 2000 });
  } else {
    window.setTimeout(initialize, 200);
  }
};
window.requestAnimationFrame(() =>
  window.requestAnimationFrame(initCoreWebVitalsWhenIdle),
);

// Sign out locally when the API says the session ended (lib/sessionExpiry.js).
// ProtectedRoute then sends the user to Login. The user check means a burst
// of failures signs out once.
onSessionEnded(() => {
  if (!store.getState().auth.user) return;
  store.dispatch(logout());
  showToast(i18n.t("ui.main.yourSessionHasEndedPlease"), "info", 6000);
});

// A cart carried into a wallet's in-app browser (lib/cartHandoff.js).
restoreHandedOffCart({ store, persistor: persistor ?? undefined });

// Service worker for the web only. In the APK the bundle is already local,
// and a cached shell could keep overriding app updates with no way for the
// user to clear it. Registered here instead of via injectRegister, which
// can't tell it's running natively. Failure is harmless.
// Registered once the page has loaded and the browser is idle: installing it
// starts downloading the precache, which shouldn't compete with the first
// paint for bandwidth.
if (!isNative() && "serviceWorker" in navigator) {
  // requestIdleCallback can run almost immediately after load on a quiet page.
  // The service worker then starts precaching the whole app while the first
  // route is still loading its hero/catalog images. Wait until the first-view
  // content has had time to settle before beginning that background transfer.
  const FIRST_VIEW_GRACE_MS = 10_000;
  const register = () =>
    import("virtual:pwa-register")
      .then(({ registerSW }) => registerSW({ immediate: true }))
      .catch((err) =>
        console.warn("Service worker registration skipped:", err),
      );
  const idleWindow = window as Window & {
    requestIdleCallback?: (
      callback: () => void,
      options?: { timeout: number },
    ) => number;
  };
  const whenIdle = () =>
    typeof idleWindow.requestIdleCallback === "function"
      ? idleWindow.requestIdleCallback(register, { timeout: 5000 })
      : window.setTimeout(register, 2000);
  const afterFirstView = () => window.setTimeout(whenIdle, FIRST_VIEW_GRACE_MS);
  if (document.readyState === "complete") afterFirstView();
  else window.addEventListener("load", afterFirstView, { once: true });
}

// Same cache key as the server, so Emotion reuses the styles
// entry-server.jsx put in <head> (lib/emotionCache.js).
const clientEmotionCache = createEmotionCache();

const rootElement = document.getElementById("root");
if (!rootElement) throw new Error('Missing client mount element "#root".');
const appElement = (
  <React.StrictMode>
    <CacheProvider value={clientEmotionCache}>
      <ThemeProvider theme={muiTheme}>
        <Provider store={store}>
          <QueryClientProvider client={queryClient}>
            <App />
          </QueryClientProvider>
        </Provider>
      </ThemeProvider>
    </CacheProvider>
  </React.StrictMode>
);

if (rootElement.hasChildNodes()) {
  ReactDOM.hydrateRoot(rootElement, appElement, { onRecoverableError });
} else {
  ReactDOM.createRoot(rootElement).render(appElement);
}
