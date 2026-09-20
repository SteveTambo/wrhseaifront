import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { getLastSeenOrdersAt, markOrdersSeen } from "./orderNotifications";

describe("orderNotifications", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("returns 0 when no userId is provided", () => {
    expect(getLastSeenOrdersAt(null)).toBe(0);
  });

  it("returns 0 when the user has no seen record", () => {
    expect(getLastSeenOrdersAt("user123")).toBe(0);
  });

  it("returns the timestamp when orders are marked seen", () => {
    const now = 1600000000000;
    vi.setSystemTime(now);
    
    markOrdersSeen("user123");
    expect(getLastSeenOrdersAt("user123")).toBe(now);
  });

  it("does not store anything if no userId is provided to markOrdersSeen", () => {
    markOrdersSeen(null);
    expect(localStorage.length).toBe(0);
  });
});
