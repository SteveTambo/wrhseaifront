import React, { StrictMode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  fetchCheckoutChains: vi.fn(),
  canExecuteAtomicBatch: vi.fn(),
  connectEvmWallet: vi.fn(),
  discoverEvmWallets: vi.fn(),
  bindArcScanIntent: vi.fn(),
  settleArcIntent: vi.fn(),
}));

vi.mock("../../api/httpClient", () => ({ http: { get: mocks.get } }));
vi.mock("../../api/multichainApi", () => ({
  fetchCheckoutChains: mocks.fetchCheckoutChains,
}));
vi.mock("../../hooks/useDocumentMeta", () => ({ default: () => {} }));
vi.mock("../../lib/evmWallet", () => ({
  canExecuteAtomicBatch: mocks.canExecuteAtomicBatch,
  connectEvmWallet: mocks.connectEvmWallet,
  discoverEvmWallets: mocks.discoverEvmWallets,
}));
vi.mock("../../lib/arcScanPay", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../lib/arcScanPay")>();
  return {
    ...actual,
    bindArcScanIntent: mocks.bindArcScanIntent,
    settleArcIntent: mocks.settleArcIntent,
  };
});

import ArcPayPage from "./ArcPayPage";

describe("ArcPayPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.get.mockResolvedValue({
      data: { status: "waiting", productIds: [42] },
    });
    mocks.fetchCheckoutChains.mockResolvedValue([
      { chain: "evm:5042002", chainId: 5042002 },
    ]);
    mocks.canExecuteAtomicBatch.mockResolvedValue(true);
    mocks.connectEvmWallet.mockResolvedValue(
      "0x0000000000000000000000000000000000000001",
    );
    mocks.discoverEvmWallets.mockResolvedValue([
      { brand: "metamask", provider: {} },
    ]);
    mocks.bindArcScanIntent.mockResolvedValue({
      payer: "0x0000000000000000000000000000000000000001",
      breakdown: { total: 4.25 },
    });
    mocks.settleArcIntent.mockResolvedValue({});
  });

  it("opens MetaMask and starts payment automatically after the QR page loads", async () => {
    render(
      <StrictMode>
        <MemoryRouter initialEntries={["/pay/arc/session-token"]}>
          <Routes>
            <Route path="/pay/arc/:token" element={<ArcPayPage />} />
          </Routes>
        </MemoryRouter>
      </StrictMode>,
    );

    expect(await screen.findByText("Payment received.")).toBeInTheDocument();
    expect(mocks.connectEvmWallet).toHaveBeenCalledOnce();
    expect(mocks.bindArcScanIntent).toHaveBeenCalledWith(
      "session-token",
      "0x0000000000000000000000000000000000000001",
    );
    expect(mocks.settleArcIntent).toHaveBeenCalledOnce();
  });

  it("does not connect MetaMask for a cancelled QR", async () => {
    mocks.get.mockResolvedValue({
      data: { status: "cancelled", productIds: [42] },
    });
    render(
      <MemoryRouter initialEntries={["/pay/arc/session-token"]}>
        <Routes>
          <Route path="/pay/arc/:token" element={<ArcPayPage />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(
      await screen.findByText("This Arc payment QR was cancelled."),
    ).toBeInTheDocument();
    expect(mocks.connectEvmWallet).not.toHaveBeenCalled();
  });
});
