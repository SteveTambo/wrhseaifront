import { describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ post: vi.fn() }));
vi.mock("../api/httpClient", () => ({ http: { post: mocks.post } }));

import {
  canReplaceArcScan,
  cancelUnboundArcScan,
  intentForVisit,
  metamaskArcPayUrl,
} from "./arcScanPay";

describe("Arc scan pay", () => {
  it("builds the legacy MetaMask page link for previously issued QR codes", () => {
    expect(metamaskArcPayUrl("https://www.wrhse.top", "token")).toBe(
      "https://metamask.app.link/dapp/https://www.wrhse.top/pay/arc/token",
    );
  });

  it("cancels the QR only through its token and returns the server decision", async () => {
    mocks.post.mockResolvedValue({
      data: { cancelled: false, reason: "bound" },
    });
    await expect(cancelUnboundArcScan("token with space")).resolves.toEqual({
      cancelled: false,
      reason: "bound",
    });
    expect(mocks.post).toHaveBeenCalledWith(
      "/webthree/evm/arc-scan/token%20with%20space/cancel",
    );
  });

  it("replaces a code only after it expires unpaid", () => {
    expect(
      canReplaceArcScan("waiting", new Date(Date.now() - 1000).toISOString()),
    ).toBe(true);
    expect(
      canReplaceArcScan("paid", new Date(Date.now() - 1000).toISOString()),
    ).toBe(false);
    expect(
      canReplaceArcScan("bound", new Date(Date.now() + 60_000).toISOString()),
    ).toBe(false);
  });

  it("resumes one saved intent for the same account", async () => {
    const saved = { payer: "0xabc", intentId: "evm:5042002:one" };
    const bind = vi.fn();
    await expect(intentForVisit(saved, "0xABC", bind)).resolves.toBe(saved);
    expect(bind).not.toHaveBeenCalled();

    const created = { payer: "0xabc", intentId: "evm:5042002:two" };
    bind.mockResolvedValue(created);
    await expect(intentForVisit(null, "0xabc", bind)).resolves.toBe(created);
    await expect(intentForVisit(created, "0xabc", bind)).resolves.toBe(created);
    expect(bind).toHaveBeenCalledTimes(1);
  });
});
