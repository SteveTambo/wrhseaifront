import cartReducer, { type CartState } from "./cartReducer";
import { normalizeCartItems } from "./cartStock";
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
  createTransform,
  type PersistConfig,
} from "redux-persist";
import storage from "redux-persist/lib/storage";
import type { QueryClient } from "@tanstack/react-query";
import { queryClient } from "../lib/queryClient";
import { sessionCacheMiddleware } from "../lib/sessionCache";

export const persistConfig: PersistConfig<ReturnType<typeof rootReducer>> = {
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
  // A cart saved before stock was enforced may hold more than is available.
  transforms: [
    createTransform<unknown, unknown>(
      (inbound) => inbound,
      (outbound) => {
        const saved = outbound as Partial<CartState> | null;
        return {
          ...saved,
          products: Array.isArray(saved?.products)
            ? normalizeCartItems(saved.products)
            : [],
        };
      },
      { whitelist: ["cart"] },
    ),
  ],
};

export const rootReducer = combineReducers({
  cart: cartReducer,
  auth: authReducer,
  wallet: walletReducer,
});

export type RootState = ReturnType<typeof rootReducer>;

interface AppStoreOptions {
  preloadedState?: Partial<RootState>;
  persist?: boolean;
  queryCache?: QueryClient;
}

export function createAppStore({
  preloadedState,
  persist = false,
  queryCache,
}: AppStoreOptions = {}) {
  // persistReducer wraps the state with redux-persist's `_persist` key, which
  // nothing outside this file reads, so both branches share one type.
  const reducer = (
    persist ? persistReducer(persistConfig, rootReducer) : rootReducer
  ) as typeof rootReducer;

  return configureStore({
    reducer,
    preloadedState,
    middleware: (getDefaultMiddleware) => {
      const defaults = getDefaultMiddleware({
        serializableCheck: {
          ignoredActions: [FLUSH, REHYDRATE, PAUSE, PERSIST, PURGE, REGISTER],
        },
      });
      return (
        queryCache
          ? defaults.concat(sessionCacheMiddleware(queryCache))
          : defaults
      ) as typeof defaults;
    },
  });
}

export type AppStore = ReturnType<typeof createAppStore>;
export type AppDispatch = AppStore["dispatch"];

const isBrowser = typeof window !== "undefined";

export const store = createAppStore({
  persist: isBrowser,
  queryCache: isBrowser ? queryClient : undefined,
});

export const persistor = isBrowser ? persistStore(store) : null;
