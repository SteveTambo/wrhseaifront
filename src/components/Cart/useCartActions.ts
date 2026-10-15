import { connectEvmWallet, checkEvmFunds } from "../../lib/evmWallet";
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
  paymentMode: string;
  availablePaymentMethods: PaymentMethod[];
  isEvm: boolean;
  evmAvailable: boolean;
  scanAvailable: boolean;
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

export default function useCartActions(options: CartActionsOptions) {
  const evmFundsCheck = async () => {
    const target = options.chains.find(
      (chain: { chain: string }) => chain.chain === options.paymentChain,
    );
    if (!target) throw new Error("Choose a payment network first.");
    if (!options.walletAddress)
      throw new Error("Please connect your wallet first.");
    const total =
      options.paymentFlow.checkoutQuote?.total ?? totalAmount(options.products);
    await checkEvmFunds(
      target,
      options.walletAddress,
      BigInt(Math.round(total * 1e6)),
    );
  };

  const handleNext = async () => {
    if (!options.availablePaymentMethods.length) {
      options.paymentFlow.showError(
        "These products do not share an accepted payment currency. Remove one product before checkout.",
      );
      return;
    }
    if (options.paymentMode !== "scan" && !options.walletAddress) {
      options.paymentFlow.showError("Please connect your wallet first.");
      return;
    }
    if (options.isEvm && !readEvmAttempt()) {
      try {
        await evmFundsCheck();
      } catch (error) {
        options.paymentFlow.showError(
          error instanceof Error
            ? error.message
            : "Could not check wallet funds.",
        );
        return;
      }
    }
    // Only the EVM flow's showError accepts null to clear the message.
    if (options.isEvm)
      (options.paymentFlow.showError as (message: string | null) => void)(null);
    options.setStep(STEP.DETAILS);
  };

  const handlePayment = async () => {
    if (!options.isEvm && readEvmAttempt()) {
      options.solanaPaymentFlow.showError(
        "Resolve your previous EVM payment before starting another payment.",
      );
      return;
    }
    if (
      options.isEvm &&
      options.walletAddress &&
      !options.validateForm() &&
      !readEvmAttempt()
    ) {
      try {
        const target = options.chains.find(
          (chain: { chain: string }) => chain.chain === options.paymentChain,
        );
        if (!target) throw new Error("Choose a payment network first.");
        await connectEvmWallet(target);
        await evmFundsCheck();
      } catch (error) {
        options.paymentFlow.showError(
          error instanceof Error
            ? error.message
            : "Could not check wallet funds.",
        );
        return;
      }
    }
    const validationError =
      options.paymentMode === "scan" || options.walletAddress
        ? options.validateForm()
        : null;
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
      walletAddress: options.walletAddress,
      paymentMethod: options.paymentMethod,
      ...(options.isEvm ? { paymentChain: options.paymentChain } : {}),
      validationError,
      onSuccess: () => options.setStep(STEP.SUCCESS),
      onQuoteChanged: () => options.setStep(STEP.METHOD),
    });
  };

  const handleCheckoutClick = () => {
    if (options.solanaPaymentFlow.hasPendingScan()) {
      options.setStep(STEP.SCAN);
      options.solanaPaymentFlow.resumeScan();
    } else if (
      !options.scanAvailable &&
      !options.isEvm &&
      !options.evmAvailable &&
      (!getActiveProvider() || !options.walletAddress)
    ) {
      showToast("Please connect your wallet first.", "error");
      return;
    }
    options.setOpen(true);
    preloadPdfTools()
      .then(() => options.setStaleBuild(false))
      .catch((error) => options.setStaleBuild(isStaleBuildError(error)));
  };

  return { handleNext, handlePayment, handleCheckoutClick };
}
