import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CartItem } from "../../redux/cartReducer";

const mocks = vi.hoisted(() => ({
  projectId: "test-project-id",
  fetchChains: vi.fn(),
  createProvider: vi.fn(),
  beginPairing: vi.fn(),
  asInjectedProvider: vi.fn(),
  connect: vi.fn(),
  canExecuteAtomicBatch: vi.fn(),
  bind: vi.fn(),
  settle: vi.fn(),
  provider: {
    connect: vi.fn(),
    disconnect: vi.fn(),
    session: null as { topic: string } | null,
  },
  rpc: { request: vi.fn() },
}));

vi.mock("../../config", () => ({
  config: {
    get walletConnectProjectId() {
      return mocks.projectId;
    },
  },
}));
vi.mock("../../api/multichainApi", () => ({
  fetchCheckoutChains: mocks.fetchChains,
}));
vi.mock("../../lib/arcScanPay", () => ({
  bindArcScanIntent: mocks.bind,
  settleArcIntent: mocks.settle,
}));
vi.mock("../../lib/arcWalletConnect", () => ({
  ARC_TESTNET_CHAIN_ID: 5042002,
  asInjectedProvider: mocks.asInjectedProvider,
  beginArcWalletConnectPairing: mocks.beginPairing,
  createArcWalletConnectProvider: mocks.createProvider,
}));
vi.mock("../../lib/evmWallet", () => ({
  canExecuteAtomicBatch: mocks.canExecuteAtomicBatch,
  connectEvmProvider: mocks.connect,
}));

import useArcWalletConnect from "./useArcWalletConnect";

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

describe("useArcWalletConnect", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.projectId = "test-project-id";
    mocks.provider.session = null;
    mocks.provider.disconnect.mockResolvedValue(undefined);
    mocks.fetchChains.mockResolvedValue([
      {
        chain: "evm:5042002",
        chainId: 5042002,
        rpcUrl: "https://arc.example/rpc",
        enabled: true,
        ready: true,
      },
    ]);
    mocks.createProvider.mockResolvedValue(mocks.provider);
    mocks.asInjectedProvider.mockReturnValue(mocks.rpc);
    mocks.connect.mockResolvedValue(
      "0x1111111111111111111111111111111111111111",
    );
    mocks.canExecuteAtomicBatch.mockResolvedValue(true);
    mocks.bind.mockResolvedValue({ intentId: "evm:5042002:test" });
    mocks.settle
      .mockRejectedValueOnce(new Error("Wallet approval was declined."))
      .mockResolvedValue({});
  });

  it("pairs with a WalletConnect URI and retries the saved payer-bound intent", async () => {
    let resolveConnection: () => void = () => undefined;
    mocks.beginPairing.mockImplementation(() => ({
      uri: Promise.resolve("wc:pairing-topic@2?relay-protocol=irn"),
      connected: new Promise<void>((resolve) => {
        resolveConnection = resolve;
      }),
    }));
    const onUri = vi.fn();
    const { result } = renderHook(() => useArcWalletConnect(products));

    await act(async () => {
      await result.current.start("session-token", onUri);
    });
    expect(onUri).toHaveBeenCalledWith("wc:pairing-topic@2?relay-protocol=irn");
    expect(mocks.createProvider).toHaveBeenCalledWith(
      "test-project-id",
      "https://arc.example/rpc",
    );

    await act(async () => {
      resolveConnection();
    });
    await waitFor(() => expect(mocks.bind).toHaveBeenCalledOnce());
    await waitFor(() => expect(result.current.failed).toBe(true));

    await act(async () => {
      await result.current.retry("session-token", onUri);
    });
    expect(mocks.bind).toHaveBeenCalledOnce();
    expect(mocks.settle).toHaveBeenCalledTimes(2);
    expect(mocks.settle).toHaveBeenLastCalledWith(
      { intentId: "evm:5042002:test" },
      expect.any(Function),
      mocks.rpc,
    );
  });

  it("does not start pairing when no Reown project ID is configured", async () => {
    mocks.projectId = "";
    const { result } = renderHook(() => useArcWalletConnect(products));

    await expect(
      result.current.start("session-token", vi.fn()),
    ).rejects.toThrow(/QR pairing is not configured/i);
    expect(mocks.createProvider).not.toHaveBeenCalled();
  });

  it("preserves the pairing error if session cleanup also fails", async () => {
    const pairingError = new Error("WalletConnect relay unavailable");
    const cleanupError = new Error("Please call connect() before enable()");
    mocks.beginPairing.mockReturnValue({
      uri: Promise.reject(pairingError),
      connected: Promise.reject(pairingError),
    });
    mocks.provider.disconnect.mockRejectedValue(cleanupError);
    const errorLog = vi.spyOn(console, "error").mockImplementation(() => {});
    const { result } = renderHook(() => useArcWalletConnect(products));

    await expect(result.current.start("session-token", vi.fn())).rejects.toBe(
      pairingError,
    );
    expect(errorLog).toHaveBeenCalledWith(
      "Could not disconnect Arc WalletConnect session.",
      cleanupError,
    );
    errorLog.mockRestore();
  });
});
