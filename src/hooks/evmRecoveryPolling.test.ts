import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  FAST_POLL_MS,
  MAX_POLL_MS,
  nextPollDelay,
  startEvmRecoveryPolling,
  type PollOutcome,
} from "./evmRecoveryPolling";

function fakePage() {
  const listeners = new Set<() => void>();
  return {
    hidden: false,
    addEventListener: (_: string, fn: () => void) => listeners.add(fn),
    removeEventListener: (_: string, fn: () => void) => listeners.delete(fn),
    fire() {
      listeners.forEach((fn) => fn());
    },
  };
}

describe("evmRecoveryPolling", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("polls fast only while in flight, then backs off to the ceiling", () => {
    expect(nextPollDelay("inflight", 1)).toBe(FAST_POLL_MS);
    expect(nextPollDelay("idle", 1)).toBe(MAX_POLL_MS);
    expect(nextPollDelay("inflight", 40)).toBe(MAX_POLL_MS);
    expect(nextPollDelay("error", 9)).toBeGreaterThan(FAST_POLL_MS);
  });

  it("does not poll a hidden tab and resumes when it is shown", async () => {
    const page = fakePage();
    page.hidden = true;
    const check = vi.fn(async (): Promise<PollOutcome> => "inflight");
    const stop = startEvmRecoveryPolling(check, page as never);
    await vi.advanceTimersByTimeAsync(MAX_POLL_MS * 2);
    expect(check).not.toHaveBeenCalled();
    page.hidden = false;
    page.fire();
    await vi.advanceTimersByTimeAsync(0);
    expect(check).toHaveBeenCalledTimes(1);
    stop();
  });

  it("stops at a terminal outcome", async () => {
    const page = fakePage();
    const check = vi.fn(async (): Promise<PollOutcome> => "stop");
    startEvmRecoveryPolling(check, page as never);
    await vi.advanceTimersByTimeAsync(MAX_POLL_MS * 3);
    expect(check).toHaveBeenCalledTimes(1);
  });

  it("waits the ceiling when idle", async () => {
    const page = fakePage();
    const check = vi.fn(async (): Promise<PollOutcome> => "idle");
    const stop = startEvmRecoveryPolling(check, page as never);
    await vi.advanceTimersByTimeAsync(MAX_POLL_MS - 1);
    expect(check).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(check).toHaveBeenCalledTimes(2);
    stop();
  });
});
