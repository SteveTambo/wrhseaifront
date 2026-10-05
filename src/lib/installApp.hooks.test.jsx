// The React side of installApp: the platform hook that waits for mount and
// the store that tracks Chromium's single-use install prompt.
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";

const native = vi.hoisted(() => ({ value: false }));
vi.mock("./native", () => ({ isNative: () => native.value }));

import {
  promptInstall,
  useCanPromptInstall,
  useInstallPlatform,
} from "./installApp";

const IPHONE_CHROME =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/128.0.0.0 Mobile/15E148 Safari/604.1";
const IPHONE_INSTAGRAM =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 329.0.0.41.93";

/** @param {string} userAgent */
function setUserAgent(userAgent) {
  Object.defineProperty(navigator, "userAgent", {
    value: userAgent,
    configurable: true,
  });
}

afterEach(() => {
  native.value = false;
  // Deleting the own property restores jsdom's prototype getter.
  delete (/** @type {any} */ (navigator).userAgent);
  window.dispatchEvent(new Event("appinstalled"));
});

describe("useInstallPlatform", () => {
  it("reports an installed app inside the native shell", () => {
    native.value = true;
    const { result } = renderHook(() => useInstallPlatform());
    expect(result.current).toEqual({ installed: true, ios: false });
  });

  it("names the iOS browser and any in-app browser", () => {
    setUserAgent(IPHONE_CHROME);
    const { result } = renderHook(() => useInstallPlatform());
    expect(result.current).toEqual({
      installed: false,
      ios: true,
      browser: "chrome",
      inApp: null,
    });

    setUserAgent(IPHONE_INSTAGRAM);
    const second = renderHook(() => useInstallPlatform());
    expect(second.result.current).toMatchObject({
      browser: "safari",
      inApp: "Instagram",
    });
  });

  it("skips the iOS lookups elsewhere", () => {
    const { result } = renderHook(() => useInstallPlatform());
    expect(result.current).toEqual({
      installed: false,
      ios: false,
      browser: null,
      inApp: null,
    });
  });
});

describe("useCanPromptInstall", () => {
  it("follows the captured prompt event until it is used", async () => {
    const { result } = renderHook(() => useCanPromptInstall());
    expect(result.current).toBe(false);

    const event = Object.assign(
      new Event("beforeinstallprompt", { cancelable: true }),
      {
        prompt: vi.fn(async () => {}),
        userChoice: Promise.resolve({ outcome: "accepted" }),
      },
    );
    act(() => {
      window.dispatchEvent(event);
    });
    expect(result.current).toBe(true);
    expect(event.defaultPrevented).toBe(true);

    await act(async () => {
      await expect(promptInstall()).resolves.toBe("accepted");
    });
    expect(result.current).toBe(false);
  });

  it("reads a missing choice as dismissed and clears on install", async () => {
    const { result } = renderHook(() => useCanPromptInstall());
    act(() => {
      window.dispatchEvent(
        Object.assign(new Event("beforeinstallprompt", { cancelable: true }), {
          prompt: async () => {},
          userChoice: Promise.resolve(undefined),
        }),
      );
    });
    await act(async () => {
      await expect(promptInstall()).resolves.toBe("dismissed");
    });

    act(() => {
      window.dispatchEvent(
        Object.assign(new Event("beforeinstallprompt", { cancelable: true }), {
          prompt: async () => {},
        }),
      );
    });
    expect(result.current).toBe(true);
    act(() => {
      window.dispatchEvent(new Event("appinstalled"));
    });
    expect(result.current).toBe(false);
  });
});
