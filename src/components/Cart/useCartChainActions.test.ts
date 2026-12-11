import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PaymentChain } from "../../api/multichainApi";
import type { EvmWallet } from "../../lib/evmWallet";
import useCartChainActions from "./useCartChainActions";
import {
  clearEvmAttempt,
  readEvmAttempt,
  saveEvmAttempt,
} from "../../lib/evmPending";

const mocks = vi.hoisted(() => ({
  connectEvmWallet: vi.fn(),
  discoverEvmWallets: vi.fn(),
  canExecuteAtomicBatch: vi.fn(),
  mobile: false,
  androidWallet: false,
}));

vi.mock("../../lib/evmWallet", () => ({
  connectEvmWallet: mocks.connectEvmWallet,
  discoverEvmWallets: mocks.discoverEvmWallets,
  canExecuteAtomicBatch: mocks.canExecuteAtomicBatch,
}));
vi.mock("../../walletProviders", () => ({
  isMobileBrowser: () => mocks.mobile,
  isMobileDevice: () => mocks.mobile,
}));
vi.mock("../../lib/mwaBridge", () => ({
  isMwaAvailable: () => mocks.androidWallet,
}));

const account = "0x1111111111111111111111111111111111111111";
const arcChain: PaymentChain = {
  chain: "evm:5042002",
  chainId: 5042002,
  name: "Arc Testnet",
  ready: true,
  enabled: true,
  rpcUrl: "https://rpc.testnet.arc.io",
  paymentMode: "arc-router",
};
const wallet: EvmWallet = {
  id: "atomic-wallet",
  name: "Atomic Wallet",
  brand: "other",
  provider: { request: vi.fn() },
};
const metaMask: EvmWallet = {
  id: "metamask",
  name: "MetaMask",
  brand: "metamask",
  provider: { request: vi.fn() },
};

function options() {
  return {
    chains: [arcChain],
    paymentChain: arcChain.chain,
    setPaymentChain: vi.fn(),
    loading: false,
    paymentFlow: { showError: vi.fn() },
    evmPaymentFlow: {
      showError: vi.fn(),
      checkBeforeSwitch: vi.fn().mockResolvedValue(true),
    },
    solanaPaymentFlow: {
      showError: vi.fn(),
      hasPendingScan: vi.fn().mockReturnValue(false),
    },
    solanaWalletAddress: null,
    setEvmWalletAddress: vi.fn(),
    setEvmConnecting: vi.fn(),
    setPaymentMode: vi.fn(),
    setPaymentMethod: vi.fn(),
  };
}

describe("Arc wallet connection", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.connectEvmWallet.mockResolvedValue(account);
    mocks.canExecuteAtomicBatch.mockResolvedValue(true);
    mocks.discoverEvmWallets.mockResolvedValue([wallet]);
    mocks.mobile = false;
    mocks.androidWallet = false;
    clearEvmAttempt();
    sessionStorage.clear();
  });

  it("accepts a wallet only after it reports atomic-batch support", async () => {
    const config = options();
    const actions = useCartChainActions(config);
    await actions.connectEvm(wallet, arcChain);

    expect(mocks.canExecuteAtomicBatch).toHaveBeenCalledWith(
      wallet.provider,
      account,
      5042002,
    );
    expect(config.setEvmWalletAddress).toHaveBeenLastCalledWith(account);
    expect(config.setEvmConnecting).toHaveBeenNthCalledWith(1, true);
    expect(config.setEvmConnecting).toHaveBeenLastCalledWith(false);
    expect(config.paymentFlow.showError).not.toHaveBeenCalled();
  });

  it("rejects a wallet without atomic-batch support before setting its address", async () => {
    mocks.canExecuteAtomicBatch.mockResolvedValue(false);
    const config = options();
    const actions = useCartChainActions(config);
    await actions.connectEvm(wallet, arcChain);

    expect(config.setEvmWalletAddress).not.toHaveBeenCalledWith(account);
    expect(config.setEvmWalletAddress).toHaveBeenLastCalledWith(null);
    expect(config.paymentFlow.showError).toHaveBeenCalledWith(
      expect.stringContaining("Update MetaMask"),
    );
  });

  it("keeps the current account when MetaMask rejects the prompt", async () => {
    mocks.connectEvmWallet.mockRejectedValue(
      new Error("User rejected the request."),
    );
    const config = options();
    const actions = useCartChainActions(config);
    await actions.connectEvm(metaMask, arcChain);

    expect(config.setEvmWalletAddress).not.toHaveBeenCalled();
    expect(config.paymentFlow.showError).toHaveBeenCalledWith(
      "User rejected the request.",
    );
    expect(config.setEvmConnecting).toHaveBeenLastCalledWith(false);
  });

  it("connects MetaMask when Arc is selected on desktop", async () => {
    mocks.discoverEvmWallets.mockResolvedValue([wallet, metaMask]);
    const config = options();
    config.paymentChain = "solana";
    const actions = useCartChainActions(config);
    await actions.changeChain(arcChain.chain);

    expect(config.setPaymentChain).toHaveBeenCalledWith(arcChain.chain);
    expect(config.setPaymentMode).toHaveBeenCalledWith("wallet");
    expect(mocks.connectEvmWallet).toHaveBeenCalledWith(arcChain, metaMask);
  });

  it("connects MetaMask when Arc is selected on a phone", async () => {
    mocks.mobile = true;
    mocks.discoverEvmWallets.mockResolvedValue([wallet, metaMask]);
    const config = options();
    config.paymentChain = "solana";
    const actions = useCartChainActions(config);
    await actions.changeChain(arcChain.chain);

    expect(config.setPaymentChain).not.toHaveBeenCalled();
    expect(config.setPaymentMode).not.toHaveBeenCalled();
    expect(mocks.connectEvmWallet).not.toHaveBeenCalled();
  });

  it("rejects direct EVM wallet connection on a phone", async () => {
    mocks.mobile = true;
    const config = options();
    const actions = useCartChainActions(config);

    await actions.connectEvm(metaMask, arcChain);

    expect(mocks.connectEvmWallet).not.toHaveBeenCalled();
    expect(config.setEvmWalletAddress).not.toHaveBeenCalled();
  });

  it("leaves an unpaid Arc quote for Solana without asking the payments host", async () => {
    saveEvmAttempt({
      key: "unsent-quote",
      fingerprint: "saved",
      request: { paymentChain: arcChain.chain },
      beforeWallet: true,
      intent: { intentId: "evm:5042002:unsent" } as never,
    });
    const config = options();
    const actions = useCartChainActions(config);
    await actions.changeChain("solana");

    expect(config.evmPaymentFlow.checkBeforeSwitch).not.toHaveBeenCalled();
    expect(readEvmAttempt()).toBeNull();
    expect(config.setPaymentChain).toHaveBeenCalledWith("solana");
    expect(sessionStorage.getItem("wrhse.multichain.replaces")).toBe(
      "unsent-quote",
    );
  });

  it("does not leave a payment that may already have been sent", async () => {
    saveEvmAttempt({
      key: "sent-quote",
      fingerprint: "saved",
      request: { paymentChain: arcChain.chain },
      signature: "0xsent",
    });
    const config = options();
    config.evmPaymentFlow.checkBeforeSwitch.mockResolvedValueOnce(false);
    const actions = useCartChainActions(config);
    await actions.changeChain("solana");

    expect(config.evmPaymentFlow.checkBeforeSwitch).toHaveBeenCalledOnce();
    expect(config.setPaymentChain).not.toHaveBeenCalled();
    expect(readEvmAttempt()?.key).toBe("sent-quote");
  });
});
