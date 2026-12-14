import {
  connectEvmWallet,
  checkEvmFunds,
  evmAccountOnChain,
} from "../../lib/evmWallet";
import i18n from "../../i18n";
import { readEvmAttempt } from "../../lib/evmPending";
import { totalAmount } from "../../lib/orderTotals";
import { getActiveProvider } from "../../walletProviders";
import { showToast } from "../../lib/toastStore";
import { isStaleBuildError, preloadPdfTools } from "../../lib/orderPdf";
import { STEP, CUSTOMER_FIELD_IDS } from "./cartConstants";
import type useCartPaymentChain from "./useCartPaymentChain";
import type useDeliveryForm from "./useDeliveryForm";
import type {
  CheckoutInput,
  CheckoutProduct,
  PaymentMethod,
} from "../../hooks/payment/types";

type PaymentChainState = ReturnType<typeof useCartPaymentChain>;
type DeliveryFormState = ReturnType<typeof useDeliveryForm>;

export interface CartActionsOptions {
  products: CheckoutProduct[];
  chains: PaymentChainState["chains"];
  paymentChain: PaymentChainState["paymentChain"];
  paymentFlow: PaymentChainState["paymentFlow"];
  solanaPaymentFlow: PaymentChainState["solanaPaymentFlow"];
  walletAddress: string | null;
  setEvmWalletAddress: (address: string | null) => void;
  paymentMode: string;
  availablePaymentMethods: PaymentMethod[];
  isEvm: boolean;
  evmAvailable: boolean;
  scanAvailable: boolean;
  hasPendingArcScan?: boolean;
  customer: DeliveryFormState["customer"];
  detectedCountry: DeliveryFormState["detectedCountry"];
  paymentMethod: PaymentMethod;
  validateForm: DeliveryFormState["validateForm"];
  setAttemptedPay: DeliveryFormState["setAttemptedPay"];
  missingFields: DeliveryFormState["missingFields"];
  setStep: (step: string) => void;
  setOpen: (open: boolean) => void;
  setStaleBuild: (stale: boolean) => void;
}

async function checkEvmFundsForCart(
  options: CartActionsOptions,
  walletAddress: string | null,
  paymentChain: string,
) {
  const target = options.chains.find(
    (chain: { chain: string }) => chain.chain === paymentChain,
  );
  if (!target)
    throw new Error(i18n.t("ui.useCartActions.chooseAPaymentNetworkFirst"));
  if (!walletAddress)
    throw new Error(i18n.t("ui.useCartActions.pleaseConnectYourWalletFirst"));
  const total =
    options.paymentFlow.checkoutQuote?.total ?? totalAmount(options.products);
  await checkEvmFunds(target, walletAddress, BigInt(Math.round(total * 1e6)));
}

async function ensureEvmPaymentReady(
  options: CartActionsOptions,
  attempt: ReturnType<typeof readEvmAttempt>,
  payerAddress: string,
) {
  const intendedChain =
    typeof attempt?.request.paymentChain === "string"
      ? attempt.request.paymentChain
      : options.paymentChain;
  const target = options.chains.find(
    (chain: { chain: string }) => chain.chain === intendedChain,
  );
  if (!target)
    throw new Error(i18n.t("ui.useCartActions.chooseAPaymentNetworkFirst"));
  if (!(await evmAccountOnChain(target, payerAddress))) {
    const connectedAddress = await connectEvmWallet(target);
    if (attempt) {
      if (connectedAddress.toLowerCase() !== payerAddress.toLowerCase())
        throw new Error(i18n.t("ui.evmWallet.walletNetworkOrPaymentTerms"));
    } else {
      payerAddress = connectedAddress;
      options.setEvmWalletAddress(connectedAddress);
    }
  }
  await checkEvmFundsForCart(options, payerAddress, intendedChain);
  return payerAddress;
}

function handleCheckoutClick(options: CartActionsOptions) {
  if (options.solanaPaymentFlow.hasPendingScan()) {
    options.setStep(STEP.SCAN);
    options.solanaPaymentFlow.resumeScan();
  } else if (options.hasPendingArcScan) {
    options.setStep(STEP.SCAN);
  } else if (
    !options.scanAvailable &&
    !options.isEvm &&
    !options.evmAvailable &&
    (!getActiveProvider() || !options.walletAddress)
  ) {
    showToast(
      i18n.t("ui.useCartActions.pleaseConnectYourWalletFirst"),
      "error",
    );
    return;
  }
  options.setOpen(true);
  preloadPdfTools()
    .then(() => options.setStaleBuild(false))
    .catch((error) => options.setStaleBuild(isStaleBuildError(error)));
}

export default function useCartActions(options: CartActionsOptions) {
  const handleNext = async () => {
    if (!options.availablePaymentMethods.length) {
      options.paymentFlow.showError(
        i18n.t("ui.useCartActions.theseProductsDoNotShare"),
      );
      return false;
    }
    if (options.isEvm && options.paymentMode === "scan") {
      options.paymentFlow.showError(
        i18n.t("ui.useCartActions.pleaseConnectYourWalletFirst"),
      );
      return false;
    }
    if (options.paymentMode !== "scan" && !options.walletAddress) {
      const message = i18n.t("ui.useCartActions.pleaseConnectYourWalletFirst");
      options.paymentFlow.showError(message);
      showToast(message, "error");
      return false;
    }
    if (options.isEvm && options.paymentMode !== "scan" && !readEvmAttempt()) {
      try {
        await checkEvmFundsForCart(
          options,
          options.walletAddress,
          options.paymentChain,
        );
      } catch (error) {
        options.paymentFlow.showError(
          error instanceof Error
            ? error.message
            : i18n.t("ui.useCartActions.couldNotCheckWalletFunds"),
        );
        return false;
      }
    }
    // Only the EVM flow's showError accepts null to clear the message.
    if (options.isEvm)
      (options.paymentFlow.showError as (message: string | null) => void)(null);
    options.setStep(STEP.DETAILS);
    return true;
  };

  const handlePayment = async () => {
    const evmAttempt = options.isEvm ? readEvmAttempt() : null;
    let payerAddress = options.walletAddress;
    if (evmAttempt) {
      const intentPayer = evmAttempt.intent?.payer;
      const requestPayer = evmAttempt.request.walletAddress;
      payerAddress =
        typeof intentPayer === "string"
          ? intentPayer
          : typeof requestPayer === "string"
            ? requestPayer
            : payerAddress;
    }
    if (!options.isEvm && readEvmAttempt()) {
      options.solanaPaymentFlow.showError(
        i18n.t("ui.useCartActions.resolveYourPreviousEvmPayment"),
      );
      return;
    }
    if (options.isEvm && options.paymentMode === "scan") {
      options.paymentFlow.showError(
        options.hasPendingArcScan
          ? i18n.t("checkout.scan.arcPending")
          : i18n.t("ui.useCartActions.pleaseConnectYourWalletFirst"),
      );
      return;
    }
    if (options.isEvm && options.hasPendingArcScan) {
      options.paymentFlow.showError(i18n.t("checkout.scan.arcPending"));
      return;
    }
    const validationError =
      options.paymentMode === "scan" || payerAddress
        ? options.validateForm()
        : null;
    const mayHaveBeenSent = Boolean(
      evmAttempt?.signature ||
      evmAttempt?.batch ||
      Object.keys(evmAttempt?.sent || {}).length,
    );
    if (
      options.isEvm &&
      payerAddress &&
      !validationError &&
      (!evmAttempt || (evmAttempt.beforeWallet === true && !mayHaveBeenSent))
    ) {
      try {
        payerAddress = await ensureEvmPaymentReady(
          options,
          evmAttempt,
          payerAddress,
        );
      } catch (error) {
        options.paymentFlow.showError(
          error instanceof Error
            ? error.message
            : i18n.t("ui.useCartActions.couldNotCheckWalletFunds"),
        );
        return;
      }
    }
    if (validationError) {
      options.setAttemptedPay(true);
      const first = options.missingFields.find(
        ([key]: [string, string]) =>
          CUSTOMER_FIELD_IDS[key as keyof typeof CUSTOMER_FIELD_IDS],
      );
      const fieldId = first
        ? CUSTOMER_FIELD_IDS[first[0] as keyof typeof CUSTOMER_FIELD_IDS]
        : "";
      document.getElementById(fieldId)?.focus?.();
    }
    const pay =
      !options.isEvm && options.paymentMode === "scan"
        ? options.solanaPaymentFlow.scanPay
        : options.paymentFlow.pay;
    // The EVM variant of `pay` also needs paymentChain, which is only sent
    // (below) when isEvm, so the two signatures are called through one shape.
    return (pay as (input: CheckoutInput) => Promise<void>)({
      products: options.products,
      customer: options.customer,
      detectedCountry: options.detectedCountry,
      walletAddress: payerAddress,
      paymentMethod: options.paymentMethod,
      ...(options.isEvm ? { paymentChain: options.paymentChain } : {}),
      validationError,
      onSuccess: () => options.setStep(STEP.SUCCESS),
      onQuoteChanged: () => options.setStep(STEP.METHOD),
    });
  };

  return {
    handleNext,
    handlePayment,
    handleCheckoutClick: () => handleCheckoutClick(options),
  };
}
