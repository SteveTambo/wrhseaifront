import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CartItem } from "../../redux/cartReducer";

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  cancelUnboundArcScan: vi.fn(),
  startWalletConnect: vi.fn(),
  retryWalletConnect: vi.fn(),
  cancelWalletConnect: vi.fn(),
  hasWalletConnectFlow: vi.fn(),
  assertWalletConnectConfigured: vi.fn(),
}));

vi.mock("../../api/httpClient", () => ({
  http: { get: mocks.get, post: mocks.post },
}));
vi.mock("../../lib/arcScanPay", () => ({
  cancelUnboundArcScan: mocks.cancelUnboundArcScan,
}));
vi.mock("./useArcWalletConnect", () => ({
  default: () => ({
    busy: false,
    failed: false,
    error: null,
    assertConfigured: mocks.assertWalletConnectConfigured,
    hasFlow: mocks.hasWalletConnectFlow,
    start: mocks.startWalletConnect,
    retry: mocks.retryWalletConnect,
    cancel: mocks.cancelWalletConnect,
  }),
}));

import useArcDesktopScan from "./useArcDesktopScan";

const expiry = new Date(Date.now() + 60_000).toISOString();
const products: CartItem[] = [
  {
    id: 42,
    title: "Test item",
    price: 4.25,
    isConsignment: false,
    supplierWallet: null,
    quantity: 1,
    tenantSlug: null,
    areaIds: [],
  },
];

describe("useArcDesktopScan replacement", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.get.mockResolvedValue({
      data: {
        status: "waiting",
        expiresAt: expiry,
        intentId: null,
        payer: null,
      },
    });
    mocks.post
      .mockResolvedValueOnce({ data: { token: "first", expiresAt: expiry } })
      .mockResolvedValue({ data: { token: "next", expiresAt: expiry } });
    mocks.startWalletConnect.mockImplementation((token: string) =>
      Promise.resolve(`wc:pairing-topic-${token}@2?relay-protocol=irn`),
    );
    mocks.hasWalletConnectFlow.mockReturnValue(false);
  });

  it("cancels an unbound QR and creates its replacement immediately", async () => {
    mocks.cancelUnboundArcScan.mockResolvedValue({ cancelled: true });
    const { result } = renderHook(() =>
      useArcDesktopScan({
        products,
        setStep: vi.fn(),
        setOpen: vi.fn(),
      }),
    );

    await act(async () => {
      await result.current.startArcScan({});
    });
    expect(result.current.arcScan?.qrUrl).toMatch(/^wc:/);
    await act(async () => {
      await result.current.replaceArcScan();
    });

    expect(mocks.cancelUnboundArcScan).toHaveBeenCalledWith("first");
    expect(mocks.cancelWalletConnect).toHaveBeenCalledWith("first");
    expect(mocks.post).toHaveBeenCalledTimes(2);
    await waitFor(() =>
      expect(result.current.arcScan?.checkoutToken).toBe("next"),
    );
    expect(result.current.arcScanError).toBeNull();
  });

  it("does not create a session when WalletConnect is not configured", async () => {
    mocks.assertWalletConnectConfigured.mockImplementationOnce(() => {
      throw new Error("WalletConnect is not configured.");
    });
    const { result } = renderHook(() =>
      useArcDesktopScan({
        products,
        setStep: vi.fn(),
        setOpen: vi.fn(),
      }),
    );

    await expect(
      act(async () => result.current.startArcScan({})),
    ).rejects.toThrow("WalletConnect is not configured.");
    expect(mocks.post).not.toHaveBeenCalled();
  });

  it("cancels the unbound session if WalletConnect pairing cannot start", async () => {
    mocks.startWalletConnect.mockRejectedValueOnce(
      new Error("WalletConnect is unavailable."),
    );
    const { result } = renderHook(() =>
      useArcDesktopScan({
        products,
        setStep: vi.fn(),
        setOpen: vi.fn(),
      }),
    );

    await expect(
      act(async () => result.current.startArcScan({})),
    ).rejects.toThrow("WalletConnect is unavailable.");
    expect(mocks.post).toHaveBeenCalledOnce();
    expect(mocks.cancelUnboundArcScan).toHaveBeenCalledWith("first");
  });

  it("keeps a bound QR when its authorization is not safe to replace", async () => {
    mocks.get.mockResolvedValue({
      data: {
        status: "bound",
        expiresAt: expiry,
        intentId: "evm:5042002:one",
        payer: "0x1111111111111111111111111111111111111111",
        canReplace: false,
      },
    });
    mocks.cancelUnboundArcScan.mockResolvedValue({
      cancelled: false,
      reason: "bound",
    });
    const { result } = renderHook(() =>
      useArcDesktopScan({
        products,
        setStep: vi.fn(),
        setOpen: vi.fn(),
      }),
    );

    await act(async () => {
      await result.current.startArcScan({});
    });
    await act(async () => {
      await result.current.replaceArcScan();
    });

    expect(mocks.post).toHaveBeenCalledOnce();
    expect(result.current.arcScan?.checkoutToken).toBe("first");
    expect(result.current.arcScanError).toMatch(/may still be payable/i);
  });
});
