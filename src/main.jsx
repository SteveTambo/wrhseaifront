import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { persistor, store } from "./redux/store";
import { Provider } from "react-redux";
import { PersistGate } from "redux-persist/integration/react";
import { Buffer } from "buffer";
import process from "process";
import { initNative } from "./lib/native";
import "react-loading-skeleton/dist/skeleton.css";

globalThis.Buffer = Buffer;
globalThis.process = process;

// Safe-area insets, status bar, splash teardown, the Android back button
// and external-link routing. A no-op in a browser tab; see lib/native.js.
// Kicked off here rather than from a component so the first inset read is
// already in flight while React mounts; the splash screen covers whatever
// is left of that gap, and it hides itself once this has finished.
initNative();

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <Provider store={store}>
      <PersistGate loading={"loading"} persistor={persistor}>
        <App />
      </PersistGate>
    </Provider>
  </React.StrictMode>,
);
