import { capturePerformanceMetric } from "./errorTracking";

type VitalName = "LCP" | "INP" | "CLS" | "TTFB";

function scheduleReport(name: VitalName, value: number) {
  if (!Number.isFinite(value) || value < 0) return;
  capturePerformanceMetric(name, value);
}

export function initCoreWebVitals() {
  if (typeof window === "undefined" || !("PerformanceObserver" in window))
    return;

  let cls = 0;
  let lcp = 0;
  let inp = 0;
  let reported = false;

  try {
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        lcp = (entry as PerformanceEntry & { startTime: number }).startTime;
      }
    }).observe({ type: "largest-contentful-paint", buffered: true });
  } catch {
    // Older browsers may expose PerformanceObserver without supporting this entry type.
  }

  try {
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        const shift = entry as PerformanceEntry & {
          hadRecentInput?: boolean;
          value?: number;
        };
        if (!shift.hadRecentInput) cls += shift.value || 0;
      }
    }).observe({ type: "layout-shift", buffered: true });
  } catch {
    // Older browsers may expose PerformanceObserver without supporting this entry type.
  }

  try {
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        const event = entry as PerformanceEntry & { duration?: number };
        inp = Math.max(inp, event.duration || 0);
      }
    }).observe({ type: "event", buffered: true });
  } catch {
    // Older browsers may expose PerformanceObserver without supporting this entry type.
  }

  const report = () => {
    if (reported) return;
    reported = true;
    if (lcp) scheduleReport("LCP", lcp);
    if (inp) scheduleReport("INP", inp);
    if (cls) scheduleReport("CLS", cls);

    const navigation = performance.getEntriesByType("navigation")[0] as
      (PerformanceEntry & { responseStart?: number }) | undefined;
    if (navigation?.responseStart)
      scheduleReport("TTFB", navigation.responseStart);
  };

  window.addEventListener("pagehide", report, { once: true });
  window.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") report();
  });
}
