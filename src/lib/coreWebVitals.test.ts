import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CLSMetric, INPMetric, LCPMetric, TTFBMetric } from "web-vitals";
import { onCLS, onINP, onLCP, onTTFB } from "web-vitals";
import { initCoreWebVitals } from "./coreWebVitals";

const mocks = vi.hoisted(() => ({
  capturePerformanceMetric: vi.fn(),
  onCLS: vi.fn(),
  onINP: vi.fn(),
  onLCP: vi.fn(),
  onTTFB: vi.fn(),
}));

vi.mock("web-vitals", () => ({
  onCLS: mocks.onCLS,
  onINP: mocks.onINP,
  onLCP: mocks.onLCP,
  onTTFB: mocks.onTTFB,
}));
vi.mock("./errorTracking", () => ({
  capturePerformanceMetric: mocks.capturePerformanceMetric,
}));

const fields = (value: number) => ({
  id: "test-metric",
  value,
  delta: value,
  rating: "good" as const,
  navigationType: "navigate" as const,
  navigationId: 1,
});
const clsMetric = (value: number): CLSMetric => ({
  ...fields(value),
  name: "CLS",
  entries: [],
});
const inpMetric = (value: number): INPMetric => ({
  ...fields(value),
  name: "INP",
  entries: [],
});
const lcpMetric = (value: number): LCPMetric => ({
  ...fields(value),
  name: "LCP",
  entries: [],
});
const ttfbMetric = (value: number): TTFBMetric => ({
  ...fields(value),
  name: "TTFB",
  entries: [],
});

describe("core web vitals", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("registers standard web-vitals callbacks only for sampled visitors", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.09);

    initCoreWebVitals();

    expect(onCLS).toHaveBeenCalledOnce();
    expect(onINP).toHaveBeenCalledOnce();
    expect(onLCP).toHaveBeenCalledOnce();
    expect(onTTFB).toHaveBeenCalledOnce();

    vi.mocked(onCLS).mock.calls[0][0](clsMetric(1));
    vi.mocked(onINP).mock.calls[0][0](inpMetric(2));
    vi.mocked(onLCP).mock.calls[0][0](lcpMetric(3));
    vi.mocked(onTTFB).mock.calls[0][0](ttfbMetric(4));

    expect(mocks.capturePerformanceMetric.mock.calls).toEqual([
      ["CLS", 1],
      ["INP", 2],
      ["LCP", 3],
      ["TTFB", 4],
    ]);
  });

  it("does not register or report metrics for unsampled visitors", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.1);

    initCoreWebVitals();

    expect(onCLS).not.toHaveBeenCalled();
    expect(onINP).not.toHaveBeenCalled();
    expect(onLCP).not.toHaveBeenCalled();
    expect(onTTFB).not.toHaveBeenCalled();
    expect(mocks.capturePerformanceMetric).not.toHaveBeenCalled();
  });
});
