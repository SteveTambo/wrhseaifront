import { useCallback, useEffect, useRef, useState } from "react";
import { fetchStatus } from "../../api/statusApi";
import type { StatusPhase } from "./statusModel";

const REFRESH_MS = 60_000;

/**
 * Loads /status once on mount, then every 60 seconds while the tab is
 * visible. A hidden tab makes no requests; becoming visible again refetches
 * if the last result is older than a minute. Aborts on unmount.
 *
 * The first render is always `loading`, on the server and in the browser, so
 * hydration agrees; the fetch happens in an effect.
 */
export function useStatus(): { phase: StatusPhase; refresh: () => void } {
  const [phase, setPhase] = useState<StatusPhase>({ kind: "loading" });
  const loadRef = useRef<() => void>(() => {});

  useEffect(() => {
    let active = true;
    let controller: AbortController | null = null;
    let lastStarted = 0;

    const load = () => {
      if (!active || controller) return;
      const current = new AbortController();
      controller = current;
      lastStarted = Date.now();
      fetchStatus({ signal: current.signal })
        .then((data) => {
          if (active) setPhase({ kind: "ready", data, fetchedAt: Date.now() });
        })
        .catch(() => {
          if (active && !current.signal.aborted) setPhase({ kind: "error" });
        })
        .finally(() => {
          if (controller === current) controller = null;
        });
    };
    loadRef.current = load;

    const visible = () => document.visibilityState === "visible";
    const onVisibility = () => {
      if (visible() && Date.now() - lastStarted > REFRESH_MS) load();
    };

    if (visible()) load();
    const timer = setInterval(() => {
      if (visible()) load();
    }, REFRESH_MS);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      active = false;
      controller?.abort();
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
      loadRef.current = () => {};
    };
  }, []);

  const refresh = useCallback(() => loadRef.current(), []);
  return { phase, refresh };
}
