import { connectEvmWallet, checkEvmFunds } from "../../lib/evmWallet";
import { readEvmAttempt } from "../../lib/evmPending";
import { totalAmount } from "../../lib/orderTotals";
import { getActiveProvider } from "../../walletProviders";
import { showToast } from "../../lib/toastStore";
import { isStaleBuildError, preloadPdfTools } from "../../lib/orderPdf";
import { STEP, CUSTOMER_FIELD_IDS } from "./cartConstants";

/** @param {any} options */
export default function useCartActions(options) {
  const evmFundsCheck = async () => {
    const target = options.chains.find(
      /** @param {any} chain */ (chain) => chain.chain === options.paymentChain,
    );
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
    if (options.isEvm) options.paymentFlow.showError(null);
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
        await connectEvmWallet(
          options.chains.find(
            /** @param {any} chain */ (chain) =>
              chain.chain === options.paymentChain,
          ),
        );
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
        /** @param {[string,string]} field */ ([key]) =>
          CUSTOMER_FIELD_IDS[
            /** @type {keyof typeof CUSTOMER_FIELD_IDS} */ (key)
          ],
      );
      const fieldId = first
        ? CUSTOMER_FIELD_IDS[
            /** @type {keyof typeof CUSTOMER_FIELD_IDS} */ (first[0])
          ]
        : "";
      document.getElementById(fieldId)?.focus?.();
    }
    const pay =
      !options.isEvm && options.paymentMode === "scan"
        ? options.solanaPaymentFlow.scanPay
        : options.paymentFlow.pay;
    return pay({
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
