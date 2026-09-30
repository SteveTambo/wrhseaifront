// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import cartReducer from "./cartReducer";
import authReducer from "./authSlice";
import walletReducer from "./walletSlice";
import { combineReducers, configureStore } from "@reduxjs/toolkit";
import {
  persistStore,
  persistReducer,
  FLUSH,
  REHYDRATE,
  PAUSE,
  PERSIST,
  PURGE,
  REGISTER,
} from "redux-persist";
import storage from "redux-persist/lib/storage";

export const persistConfig = {
  key: "root",
  version: 1,
  storage,
  // Cart contents and the signed-in account survive a reload. The account is
  // display only (authSlice.js): the httpOnly cookie is what authenticates,
  // Navbar re-reads the account once per load, and a SESSION_ENDED reply
  // signs out (main.jsx), so a stale copy can't outlive the session. Without
  // it every reload looked signed out and protected pages bounced to /login.
  // The wallet address is not persisted: it links a person to an on-chain
  // identity, so it lives only for the tab (saveWalletAddress in
  // walletProviders.js) and is re-read from the wallet.
  whitelist: ["cart", "auth"],
};

export const rootReducer = combineReducers({
  cart: cartReducer,
  auth: authReducer,
  wallet: walletReducer,
});

export function createAppStore({ preloadedState, persist = false } = {}) {
  const reducer = persist
    ? persistReducer(persistConfig, rootReducer)
    : rootReducer;

  return configureStore({
    reducer,
    preloadedState,
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware({
        serializableCheck: {
          ignoredActions: [FLUSH, REHYDRATE, PAUSE, PERSIST, PURGE, REGISTER],
        },
      }),
  });
}

const isBrowser = typeof window !== "undefined";

export const store = createAppStore({ persist: isBrowser });

export const persistor = isBrowser ? persistStore(store) : null;
