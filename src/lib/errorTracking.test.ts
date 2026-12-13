import { afterEach, describe, it, expect, vi } from "vitest";
import {
  scrubUrl,
  scrubEvent,
  prepareSentryEvent,
  capturePerformanceMetric,
} from "./errorTracking";

const sentryMock = vi.hoisted(() => ({
  init: vi.fn(),
  captureException: vi.fn(),
  captureMessage: vi.fn(),
}));

vi.mock("../config", () => ({
  config: {
    sentryDsn: "https://example.test/1",
    mode: "test",
    release: "",
  },
}));
vi.mock("@sentry/react", () => sentryMock);

afterEach(() => vi.unstubAllGlobals());

// An error report goes to a third party, so the credentials that live in
// this app's URLs must never be in one.

describe("error-report scrubbing", () => {
  it("redacts ticket codes, share tokens and payment intent ids in URLs", () => {
    expect(
      scrubUrl("https://www.wrhse.top/verify/Zq3v9_Kk2LmN8pQrStUv1w"),
    ).toBe("https://www.wrhse.top/verify/[redacted]");
    expect(scrubUrl("/store/private/a1B2c3D4e5F6g7H8i9J0")).toBe(
      "/store/private/[redacted]",
    );
    expect(
      scrubUrl("/api/webthree/payment-intents/clz9x8y7w6v5u4t3s2r1q0p9o"),
    ).toBe("/api/webthree/payment-intents/[redacted]");
  });

  it("redacts Arc scan tokens even when the token contains no digits", () => {
    const token = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopq";
    const url = `https://www.wrhse.top/pay/arc/${token}`;
    const redacted = "https://www.wrhse.top/pay/arc/[redacted]";

    expect(scrubUrl(url)).toBe(redacted);
    const event = scrubEvent({
      type: undefined,
      request: { url },
      transaction: url,
      breadcrumbs: [{ category: "navigation", data: { url } }],
    });
    expect(event.request?.url).toBe(redacted);
    expect(event.transaction).toBe(redacted);
    expect(event.breadcrumbs?.[0].data?.url).toBe(redacted);
  });

  it("drops query strings, which carry reset tokens and wallet addresses", () => {
    expect(scrubUrl("/reset-password?token=abc")).toBe("/reset-password");
    expect(
      scrubUrl("/webthree/check-aml-eligibility?intentId=x&wallet=y"),
    ).toBe("/webthree/check-aml-eligibility");
  });

  it("leaves ordinary paths readable", () => {
    expect(scrubUrl("/product/42")).toBe("/product/42");
    expect(scrubUrl("/store/vip-women-s-club")).toBe("/store/vip-women-s-club");
  });

  it("scrubs the event's page URL and its navigation and request breadcrumbs", () => {
    const event = scrubEvent({
      type: undefined,
      request: {
        url: "https://www.wrhse.top/collect/Zq3v9_Kk2LmN8pQrStUv1w?x=1",
        cookies: { a: "b" },
      },
      breadcrumbs: [
        {
          category: "navigation",
          data: {
            from: "/reset-password?token=abc",
            to: "/verify/Zq3v9_Kk2LmN8pQrStUv1w",
          },
        },
        {
          category: "xhr",
          data: {
            url: "https://api.wrhse.top/api/tickets/Zq3v9_Kk2LmN8pQrStUv1w/redeem",
          },
        },
      ],
    });
    expect(event.request?.url).toBe("https://www.wrhse.top/collect/[redacted]");
    expect(event.request?.cookies).toBeUndefined();
    expect(event.breadcrumbs?.[0].data).toEqual({
      from: "/reset-password",
      to: "/verify/[redacted]",
    });
    expect(event.breadcrumbs?.[1].data?.url).toBe(
      "https://api.wrhse.top/api/tickets/[redacted]/redeem",
    );
  });

  it("drops WalletConnect session-topic misses instead of reporting them", () => {
    expect(
      prepareSentryEvent(
        { type: undefined, exception: { values: [{ type: "Error" }] } },
        {
          originalException: new Error(
            "No matching key. session topic doesn't exist: 5b1362ce",
          ),
        },
      ),
    ).toBeNull();
  });

  it("loads Sentry after first paint and keeps earlier errors queued", async () => {
    const frames: FrameRequestCallback[] = [];
    const idleCallbacks: Array<() => void> = [];
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
      frames.push(callback);
      return frames.length;
    });
    vi.stubGlobal("requestIdleCallback", (callback: () => void) => {
      idleCallbacks.push(callback);
      return idleCallbacks.length;
    });

    const { initErrorTracking, captureError } = await import("./errorTracking");
    const error = new Error("early error");
    initErrorTracking();
    captureError(error);

    expect(sentryMock.init).not.toHaveBeenCalled();
    expect(frames).toHaveLength(1);
    frames.shift()?.(0);
    expect(frames).toHaveLength(1);
    frames.shift()?.(16);
    expect(idleCallbacks).toHaveLength(1);
    expect(sentryMock.init).not.toHaveBeenCalled();

    idleCallbacks.shift()?.();
    await vi.waitFor(() => {
      expect(sentryMock.init).toHaveBeenCalledOnce();
      expect(sentryMock.captureException).toHaveBeenCalledWith(
        error,
        undefined,
      );
    });

    capturePerformanceMetric("CLS", 0.043);
    await vi.waitFor(() => {
      expect(sentryMock.captureMessage).toHaveBeenCalledWith("core_web_vital", {
        level: "info",
        tags: { metric: "CLS" },
        extra: { value: 0.043 },
      });
    });
  });
});
