import { onCLS, onINP, onLCP, onTTFB } from "web-vitals";
import type { Metric } from "web-vitals";
import { capturePerformanceMetric } from "./errorTracking";

const SAMPLE_RATE = 0.1;

function report(metric: Metric) {
  switch (metric.name) {
    case "CLS":
    case "INP":
    case "LCP":
    case "TTFB":
      capturePerformanceMetric(metric.name, metric.value);
      break;
  }
}

export function initCoreWebVitals() {
  if (typeof window === "undefined" || Math.random() >= SAMPLE_RATE) return;

  onCLS(report);
  onINP(report);
  onLCP(report);
  onTTFB(report);
}
