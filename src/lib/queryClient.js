import {
  QueryClient,
  focusManager,
  onlineManager,
} from "@tanstack/react-query";
import { App } from "@capacitor/app";
import { Network } from "@capacitor/network";
import { isNative } from "./native";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Most WRHSE reads do not need to be repeated just because a component
      // remounted during navigation. Mutations explicitly invalidate the data
      // they change, while reconnect/resume still refreshes stale data.
      staleTime: 60_000,
      gcTime: 10 * 60_000,
      retry: 1,
      refetchOnWindowFocus: false,
      refetchOnReconnect: true,
    },
    // Writes in this app include payments, scans and account changes. Retrying
    // them invisibly at the UI layer is unsafe even when some endpoints have
    // their own idempotency protection.
    mutations: { retry: 0 },
  },
});

let runtimeConfigured = false;

// React Query already understands browser focus/online events. Capacitor's
// WebView lifecycle is different, so bridge the native signals explicitly:
// backgrounded apps stop being "focused", reconnects wake paused queries,
// and returning to the foreground refreshes only queries that have gone stale.
export function configureQueryRuntime() {
  if (runtimeConfigured || !isNative()) return;
  runtimeConfigured = true;

  Network.getStatus()
    .then(({ connected }) => onlineManager.setOnline(connected))
    .catch(() => {});

  Network.addListener("networkStatusChange", ({ connected }) => {
    onlineManager.setOnline(connected);
  });

  App.addListener("appStateChange", ({ isActive }) => {
    focusManager.setFocused(isActive);
    if (isActive) {
      queryClient.refetchQueries({ type: "active", stale: true });
    }
  });
}
