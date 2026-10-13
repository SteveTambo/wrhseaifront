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
      // One retry, unless the request was already retried underneath
      // (httpRetry.js retries a failing GET itself, or waited out a sleeping
      // server): stacking a second round multiplied the requests, up to six
      // for one failing read.
      retry: (failureCount, error) => {
        const config =
          /** @type {{ config?: { _waking?: boolean, _retryCount?: number } }} */ (
            error
          ).config;
        return failureCount < 1 && !config?._waking && !config?._retryCount;
      },
      refetchOnWindowFocus: false,
      refetchOnReconnect: true,
      // The default pauses a query while the browser reports offline, which
      // leaves its page on a skeleton forever. Run it anyway: it fails at
      // once (httpRetry.js) and the page shows its retry state. Mutations
      // keep the default.
      networkMode: "always",
    },
    // Writes in this app include payments, scans and account changes. Retrying
    // them invisibly at the UI layer is unsafe even when some endpoints have
    // their own idempotency protection.
    mutations: { retry: 0 },
  },
});

let runtimeConfigured = false;

// Feed Capacitor's app and network events into React Query: background
// means unfocused, reconnect resumes queries, and returning to the
// foreground refetches stale ones.
export function configureQueryRuntime() {
  if (runtimeConfigured || !isNative()) return;
  runtimeConfigured = true;

  Network.getStatus()
    .then(({ connected }) => onlineManager.setOnline(connected))
    .catch(() => {});

  Network.addListener("networkStatusChange", ({ connected }) => {
    onlineManager.setOnline(connected);
  }).catch(() => {});

  App.addListener("appStateChange", ({ isActive }) => {
    focusManager.setFocused(isActive);
    if (isActive) {
      queryClient.refetchQueries({ type: "active", stale: true });
    }
  }).catch(() => {});
}
