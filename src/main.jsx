import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { persistor, store } from "./redux/store";
import { Provider } from "react-redux";
import { PersistGate } from "redux-persist/integration/react";
import { Buffer } from "buffer";
import process from "process";
import { initNative, isNative } from "./lib/native";
import "react-loading-skeleton/dist/skeleton.css";

globalThis.Buffer = Buffer;
globalThis.process = process;

// Safe-area insets, status bar, splash teardown, the Android back button
// and external-link routing. A no-op in a browser tab; see lib/native.js.
// Kicked off here rather than from a component so the first inset read is
// already in flight while React mounts; the splash screen covers whatever
// is left of that gap, and it hides itself once this has finished.
initNative();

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

const rootElement = document.getElementById("root");
const appElement = (
  <React.StrictMode>
    <Provider store={store}>
      <PersistGate loading={"loading"} persistor={persistor}>
        <App />
      </PersistGate>
    </Provider>
  </React.StrictMode>
);

if (rootElement.hasChildNodes()) {
  ReactDOM.hydrateRoot(rootElement, appElement);
} else {
  ReactDOM.createRoot(rootElement).render(appElement);
}

