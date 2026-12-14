import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import useCartActions, { type CartActionsOptions } from "./useCartActions";

const mocks = vi.hoisted(() => ({
  checkEvmFunds: vi.fn(),
  connectEvmWallet: vi.fn(),
  evmAccountOnChain: vi.fn(),
  readEvmAttempt: vi.fn(),
  getActiveProvider: vi.fn(),
  showToast: vi.fn(),
  preloadPdfTools: vi.fn(),
  isStaleBuildError: vi.fn(),
}));

vi.mock("../../lib/evmWallet", () => ({
  checkEvmFunds: mocks.checkEvmFunds,
  connectEvmWallet: mocks.connectEvmWallet,
  evmAccountOnChain: mocks.evmAccountOnChain,
}));
vi.mock("../../lib/evmPending", () => ({
  readEvmAttempt: mocks.readEvmAttempt,
}));
vi.mock("../../walletProviders", () => ({
  getActiveProvider: mocks.getActiveProvider,
  isMobileDevice: () => false,
}));
vi.mock("../../lib/toastStore", () => ({ showToast: mocks.showToast }));
vi.mock("../../lib/orderPdf", () => ({
  preloadPdfTools: mocks.preloadPdfTools,
  isStaleBuildError: mocks.isStaleBuildError,
}));

function makeOptions(overrides = {}) {
  return {
    availablePaymentMethods: ["USDC"],
    paymentMode: "wallet",
    walletAddress: "wallet-address",
    isEvm: false,
    evmAvailable: false,
    scanAvailable: false,
    chains: [{ chain: "ethereum" }],
    paymentChain: "ethereum",
    products: [],
    paymentMethod: "USDC",
    customer: {},
    detectedCountry: "KE",
    missingFields: [],
    validateForm: () => null,
    setAttemptedPay: vi.fn(),
    setStep: vi.fn(),
    setOpen: vi.fn(),
    setEvmWalletAddress: vi.fn(),
    setStaleBuild: vi.fn(),
    paymentFlow: {
      checkoutQuote: null,
      showError: vi.fn(),
      pay: vi.fn(),
    },
    solanaPaymentFlow: {
      showError: vi.fn(),
      scanPay: vi.fn(),
      hasPendingScan: vi.fn(() => false),
      resumeScan: vi.fn(),
    },
    ...overrides,
  };
}

/** These tests pass only the fields each case exercises. */
const asOptions = (options: object) => options as unknown as CartActionsOptions;

describe("useCartActions", () => {
  afterEach(() => vi.restoreAllMocks());

  beforeEach(() => {
    vi.resetAllMocks();
    mocks.readEvmAttempt.mockReturnValue(null);
    mocks.checkEvmFunds.mockResolvedValue(true);
    mocks.connectEvmWallet.mockResolvedValue("wallet-address");
    mocks.evmAccountOnChain.mockResolvedValue(false);
    mocks.getActiveProvider.mockReturnValue(null);
    mocks.preloadPdfTools.mockResolvedValue(undefined);
    mocks.isStaleBuildError.mockReturnValue(false);
  });

  it("stops at the method step when the cart has no common payment method", async () => {
    const options = makeOptions({ availablePaymentMethods: [] });
    await useCartActions(asOptions(options)).handleNext();
    expect(options.paymentFlow.showError).toHaveBeenCalledWith(
      expect.stringContaining("do not share an accepted payment currency"),
    );
    expect(options.setStep).not.toHaveBeenCalled();
  });

  it("requires a wallet before moving from methods to details", async () => {
    const options = makeOptions({ walletAddress: null });
    await useCartActions(asOptions(options)).handleNext();
    expect(mocks.showToast).toHaveBeenCalledWith(
      "Please connect your wallet first.",
      "error",
    );
    expect(options.paymentFlow.showError).toHaveBeenCalledWith(
      "Please connect your wallet first.",
    );
    expect(options.setStep).not.toHaveBeenCalled();
  });

  it("keeps the details step closed when the EVM balance check fails", async () => {
    mocks.checkEvmFunds.mockRejectedValue(new Error("Not enough USDC"));
    const options = makeOptions({ isEvm: true });
    await useCartActions(asOptions(options)).handleNext();
    expect(options.paymentFlow.showError).toHaveBeenCalledWith(
      "Not enough USDC",
    );
    expect(options.setStep).not.toHaveBeenCalled();
  });

  it("focuses the first invalid field and passes the validation error to payment", async () => {
    const input = document.createElement("input");
    const focus = vi.spyOn(input, "focus");
    vi.spyOn(document, "getElementById").mockReturnValue(input);
    const options = makeOptions({
      missingFields: [["email", "Email"]],
      validateForm: () => "Please fill in: Email.",
    });
    await useCartActions(asOptions(options)).handlePayment();
    expect(options.setAttemptedPay).toHaveBeenCalledWith(true);
    expect(focus).toHaveBeenCalledOnce();
    expect(options.paymentFlow.pay).toHaveBeenCalledWith(
      expect.objectContaining({ validationError: "Please fill in: Email." }),
    );
  });

  it("skips reconnecting when the account is already on the payment chain", async () => {
    mocks.evmAccountOnChain.mockResolvedValue(true);
    const target = { chain: "evm:5042002", chainId: 5042002 };
    const options = makeOptions({
      isEvm: true,
      walletAddress: "0x1111111111111111111111111111111111111111",
      chains: [target],
      paymentChain: target.chain,
    });
    await useCartActions(asOptions(options)).handlePayment();
    expect(mocks.evmAccountOnChain).toHaveBeenCalledWith(
      target,
      "0x1111111111111111111111111111111111111111",
    );
    expect(mocks.connectEvmWallet).not.toHaveBeenCalled();
    expect(mocks.checkEvmFunds).toHaveBeenCalled();
    expect(options.paymentFlow.pay).toHaveBeenCalled();
  });

  it("reconnects when the account is not on the payment chain", async () => {
    const target = { chain: "evm:5042002", chainId: 5042002 };
    const options = makeOptions({
      isEvm: true,
      walletAddress: "0x1111111111111111111111111111111111111111",
      chains: [target],
      paymentChain: target.chain,
    });
    await useCartActions(asOptions(options)).handlePayment();
    expect(mocks.connectEvmWallet).toHaveBeenCalledWith(target);
    expect(mocks.checkEvmFunds).toHaveBeenCalled();
  });

  it("uses the account returned by the wallet reconnect for a new attempt", async () => {
    const connectedAddress = "0x2222222222222222222222222222222222222222";
    mocks.connectEvmWallet.mockResolvedValue(connectedAddress);
    const target = { chain: "evm:5042002", chainId: 5042002 };
    const options = makeOptions({
      isEvm: true,
      walletAddress: "0x1111111111111111111111111111111111111111",
      chains: [target],
      paymentChain: target.chain,
    });

    await useCartActions(asOptions(options)).handlePayment();

    expect(options.setEvmWalletAddress).toHaveBeenCalledWith(connectedAddress);
    expect(options.paymentFlow.pay).toHaveBeenCalledWith(
      expect.objectContaining({ walletAddress: connectedAddress }),
    );
  });

  it("reconnects an unsent EVM attempt before retrying its original quote", async () => {
    const payer = "0x1111111111111111111111111111111111111111";
    const target = { chain: "evm:5042002", chainId: 5042002 };
    mocks.readEvmAttempt.mockReturnValue({
      beforeWallet: true,
      request: { walletAddress: payer, paymentChain: target.chain },
      intent: { payer },
    });
    mocks.connectEvmWallet.mockResolvedValue(payer);
    const options = makeOptions({
      isEvm: true,
      walletAddress: payer,
      chains: [target],
      paymentChain: target.chain,
    });

    await useCartActions(asOptions(options)).handlePayment();

    expect(mocks.evmAccountOnChain).toHaveBeenCalledWith(target, payer);
    expect(mocks.connectEvmWallet).toHaveBeenCalledWith(target);
    expect(mocks.checkEvmFunds).toHaveBeenCalledWith(
      target,
      payer,
      expect.anything(),
    );
    expect(options.paymentFlow.pay).toHaveBeenCalledWith(
      expect.objectContaining({ walletAddress: payer }),
    );
  });

  it("records stale PDF preload errors while opening checkout", async () => {
    const staleError = new Error("The PDF build is stale");
    mocks.preloadPdfTools.mockRejectedValue(staleError);
    mocks.isStaleBuildError.mockReturnValue(true);
    const options = makeOptions({ scanAvailable: true });
    useCartActions(asOptions(options)).handleCheckoutClick();
    await vi.waitFor(() => {
      expect(options.setStaleBuild).toHaveBeenCalledWith(true);
    });
    expect(options.setOpen).toHaveBeenCalledWith(true);
  });
});
