import { Suspense, useEffect, useState, type ReactNode } from "react";

// Mounts its children once the browser is idle, so widgets that are not part
// of the first paint (the chat launcher, the newsletter prompt) stay out of the
// entry bundle and off the critical path. Server render and first client
// render both output nothing, so hydration still matches.
const IDLE_TIMEOUT_MS = 2000;

export default function IdleMount({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (typeof window.requestIdleCallback === "function") {
      const handle = window.requestIdleCallback(() => setReady(true), {
        timeout: IDLE_TIMEOUT_MS,
      });
      return () => window.cancelIdleCallback(handle);
    }
    const timer = window.setTimeout(() => setReady(true), 200);
    return () => window.clearTimeout(timer);
  }, []);

  return ready ? <Suspense fallback={null}>{children}</Suspense> : null;
}
