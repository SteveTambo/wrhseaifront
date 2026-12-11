import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import useCartPaymentChain from "./useCartPaymentChain";

const mocks = vi.hoisted(() => ({
  fetchCheckoutChains: vi.fn(),
  discoverEvmWallets: vi.fn(),
  restoreEvmAccount: vi.fn(),
  canExecuteAtomicBatch: vi.fn(),
  clearQuote: vi.fn(),
  mobile: false,
  actions: {} as Record<string, (value: never) => void>,
}));

vi.mock("../../api/multichainApi", () => ({
  fetchCheckoutChains: mocks.fetchCheckoutChains,
}));
vi.mock("../../lib/evmWallet", () => ({
  discoverEvmWallets: mocks.discoverEvmWallets,
  restoreEvmAccount: mocks.restoreEvmAccount,
  canExecuteAtomicBatch: mocks.canExecuteAtomicBatch,
}));
vi.mock("../../lib/evmPending", () => ({ readEvmAttempt: () => null }));
vi.mock("../../lib/evmFeature", () => ({
  EVM_CHECKOUT_ENABLED: true,
  ARC_CHECKOUT_ENABLED: true,
  showChainPicker: () => true,
}));
vi.mock("../../lib/solanaCluster", () => ({ SOLANA_CLUSTER: "devnet" }));
vi.mock("../../hooks/usePaymentFlow", () => ({
  default: () => ({ loading: false, completedOrder: null }),
}));
vi.mock("../../hooks/useEvmPaymentFlow", () => ({
  default: () => ({
    loading: false,
    completedOrder: null,
    clearQuote: mocks.clearQuote,
  }),
}));
vi.mock("../../walletProviders", () => ({
  isMobileBrowser: () => false,
  isMobileDevice: () => mocks.mobile,
  getStoredWalletId: () => null,
}));
vi.mock("../../lib/mwaBridge", () => ({ isMwaAvailable: () => false }));
vi.mock("./useCartChainActions", () => ({
  default: (options: Record<string, (value: never) => void>) => {
    mocks.actions.setEvmWalletAddress = options.setEvmWalletAddress;
    mocks.actions.setPaymentChain = options.setPaymentChain;
    return { connectEvm: vi.fn(), changeChain: vi.fn() };
  },
}));

const baseChain = { chain: "evm:84532", name: "Base Sepolia", testnet: true };
const polygonChain = {
  chain: "evm:80002",
  name: "Polygon Amoy",
  testnet: true,
};
const arcChain = {
  chain: "evm:5042002",
  name: "Arc Testnet",
  testnet: true,
  paymentMode: "arc-router",
};
const cartOf = (...ids: string[]) => ids.map((id) => ({ id })) as never;

function render(initial: string[]) {
  return renderHook(
    ({ ids }: { ids: string[] }) =>
      useCartPaymentChain({
        products: cartOf(...ids),
        solanaWalletAddress: null,
        setStep: vi.fn(),
        setOpen: vi.fn(),
      }),
    { initialProps: { ids: initial } },
  );
}

describe("useCartPaymentChain", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.discoverEvmWallets.mockResolvedValue([
      { id: "local-test", name: "Local", brand: "local-test", provider: {} },
    ]);
    mocks.restoreEvmAccount.mockResolvedValue(
      "0x1111111111111111111111111111111111111111",
    );
    mocks.canExecuteAtomicBatch.mockResolvedValue(true);
    mocks.mobile = false;
  });

  it("drops the previous cart's chains when the next fetch fails", async () => {
    mocks.fetchCheckoutChains
      .mockResolvedValueOnce([baseChain, arcChain])
      .mockRejectedValueOnce(new Error("offline"));
    const { result, rerender } = render(["a"]);
    await waitFor(() => expect(result.current.evmAvailable).toBe(true));

    rerender({ ids: ["a", "b"] });
    await waitFor(() => expect(result.current.evmAvailable).toBe(false));
  });

  it("only offers Arc Testnet while retaining other chain data for pending payments", async () => {
    mocks.fetchCheckoutChains.mockResolvedValue([
      baseChain,
      polygonChain,
      arcChain,
    ]);
    const { result } = render(["a"]);
    await waitFor(() => expect(result.current.evmAvailable).toBe(true));
    expect(result.current.chainOptions.map((chain) => chain.chain)).toEqual([
      "solana",
      "evm:5042002",
    ]);
    expect(result.current.chains.map((chain) => chain.chain)).toEqual([
      "evm:84532",
      "evm:80002",
      "evm:5042002",
    ]);
  });

  it("offers Solana only on mobile and does not discover EVM wallets", async () => {
    mocks.mobile = true;
    mocks.fetchCheckoutChains.mockResolvedValue([arcChain]);
    const { result } = render(["a"]);

    await waitFor(() => expect(result.current.paymentChain).toBe("solana"));
    expect(result.current.chainOptions.map((chain) => chain.chain)).toEqual([
      "solana",
    ]);
    expect(result.current.evmAvailable).toBe(false);
    expect(result.current.showPicker).toBe(false);
    expect(mocks.fetchCheckoutChains).not.toHaveBeenCalled();
    expect(mocks.discoverEvmWallets).not.toHaveBeenCalled();
  });

  it("drops the EVM quote when the cart changes", async () => {
    mocks.fetchCheckoutChains.mockResolvedValue([]);
    const { rerender } = render(["a"]);
    mocks.clearQuote.mockClear();
    rerender({ ids: ["a", "b"] });
    await waitFor(() => expect(mocks.clearQuote).toHaveBeenCalledTimes(1));
  });

  it("does not re-select a wallet once an EVM account is already connected", async () => {
    mocks.fetchCheckoutChains.mockResolvedValue([baseChain, arcChain]);
    const { result } = render(["a"]);
    act(() => {
      mocks.actions.setEvmWalletAddress(
        "0x2222222222222222222222222222222222222222" as never,
      );
      mocks.actions.setPaymentChain("evm:84532" as never);
    });
    await waitFor(() => expect(result.current.isEvm).toBe(true));
    await waitFor(() => expect(result.current.evmWallets).toHaveLength(1));
    expect(mocks.restoreEvmAccount).not.toHaveBeenCalled();
  });

  it("restores the approved account when none is connected yet", async () => {
    mocks.discoverEvmWallets.mockResolvedValue([
      { id: "metamask", name: "MetaMask", brand: "metamask", provider: {} },
    ]);
    mocks.fetchCheckoutChains.mockResolvedValue([baseChain, arcChain]);
    const { result } = render(["a"]);
    act(() => mocks.actions.setPaymentChain("evm:5042002" as never));
    await waitFor(() =>
      expect(result.current.evmWalletAddress).toBe(
        "0x1111111111111111111111111111111111111111",
      ),
    );
    expect(mocks.restoreEvmAccount).toHaveBeenCalledOnce();
  });

  it("offers one MetaMask provider on Arc and excludes all other wallets", async () => {
    mocks.discoverEvmWallets.mockResolvedValue([
      { id: "metamask", name: "MetaMask", brand: "metamask", provider: {} },
      {
        id: "metamask-duplicate",
        name: "MetaMask",
        brand: "metamask",
        provider: {},
      },
      { id: "phantom", name: "Phantom", brand: "phantom", provider: {} },
      { id: "other", name: "Atomic Wallet", brand: "other", provider: {} },
    ]);
    mocks.fetchCheckoutChains.mockResolvedValue([arcChain]);
    const { result } = render(["a"]);
    act(() => mocks.actions.setPaymentChain("evm:5042002" as never));
    await waitFor(() => expect(result.current.evmWallets).toHaveLength(1));
    expect(result.current.evmWallets.map((wallet) => wallet.id)).toEqual([
      "metamask",
    ]);
  });
});
