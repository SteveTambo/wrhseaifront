// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { store, persistor } from "./redux/store";
import { replaceCart } from "./redux/cartReducer";
import { takeCartFromUrl } from "./lib/cartHandoff";
import { Provider } from "react-redux";
import { CacheProvider } from "@emotion/react";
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

validateConfig();

// Native setup (lib/native.js); a no-op in the browser. Started before
// React mounts so the first inset read is already under way.
initNative();

configureQueryRuntime();

// Error reporting. A no-op unless this build has VITE_SENTRY_DSN, and
// otherwise loads the SDK in the background; see lib/errorTracking.js.
initErrorTracking();

// Sign out locally when the API says the session ended (lib/sessionExpiry.js).
// ProtectedRoute then sends the user to Login. The user check means a burst
// of failures signs out once.
onSessionEnded(() => {
  if (!store.getState().auth.user) return;
  store.dispatch(logout());
  showToast("Your session has ended. Please sign in again.", "info", 6000);
});

// A cart carried into a wallet's in-app browser (lib/cartHandoff.js).
// Applied after redux-persist has loaded this browser's saved state, which
// would otherwise overwrite it.
const handedOffCart = takeCartFromUrl();
if (handedOffCart) {
  const applyCart = () => store.dispatch(replaceCart(handedOffCart));
  if (!persistor || persistor.getState().bootstrapped) {
    applyCart();
  } else {
    const unsubscribe = persistor.subscribe(() => {
      if (!persistor.getState().bootstrapped) return;
      unsubscribe();
      applyCart();
    });
  }
}

// Service worker for the web only. In the APK the bundle is already local,
// and a cached shell could keep overriding app updates with no way for the
// user to clear it. Registered here instead of via injectRegister, which
// can't tell it's running natively. Failure is harmless.
if (!isNative() && "serviceWorker" in navigator) {
  import("virtual:pwa-register")
    .then(({ registerSW }) => registerSW({ immediate: true }))
    .catch((err) => console.warn("Service worker registration skipped:", err));
}

// Same cache key as the server, so Emotion reuses the styles
// entry-server.jsx put in <head> (lib/emotionCache.js).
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
