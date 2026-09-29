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

const persistConfig = {
  key: "root",
  version: 1,
  storage,
  // Cart contents and the public wallet address are useful across reloads.
  // Auth details remain in the in-memory store and the server-managed cookie.
  whitelist: ["cart", "wallet"],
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
