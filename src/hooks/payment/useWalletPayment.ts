import type { Dispatch, SetStateAction } from "react";
import { createSolanaConnection } from "../../lib/solanaConnection";
import { makePaymentsRequest } from "../../makePaymentsRequest";
import { asPaymentError } from "../../lib/paymentTypes";
import {
  clearPendingPayment,
  savePendingPayment,
} from "../../lib/pendingPayment";
import { signSendConfirm } from "../../lib/signSendConfirm";
import { verifyPaymentWithRetry } from "../../lib/verifyPaymentWithRetry";
import {
  clearStoredWallet,
  ensureConnected,
  getStoredWalletId,
} from "../../walletProviders";
import {
  totalAmount,
  transactionFee,
  vatAmount,
  netAmount,
} from "../../lib/orderTotals";
import { createPaymentAttempt } from "../../lib/checkout/paymentAttempt";
import { usePaymentIntent } from "./usePaymentIntent";
import { handleWalletPaymentError } from "./walletPaymentErrors";
import type {
  CheckoutCustomer,
  CheckoutProduct,
  CompletedOrder,
  PaymentMethod,
} from "./types";

type PaymentStage = "preparing" | "wallet" | "confirming" | "verifying" | null;
type EligibilityStatus =
  "checking" | "approved" | "not_eligible" | "error" | null;
type PaymentAttempt = ReturnType<typeof createPaymentAttempt>;
type EnsurePaymentIntent = ReturnType<typeof usePaymentIntent>;
type WalletCheckoutInput = {
  products: CheckoutProduct[];
  customer: CheckoutCustomer;
  detectedCountry: string | undefined;
  walletAddress: string | null;
  paymentMethod: PaymentMethod;
  validationError: string | null;
  onSuccess?: () => void;
  onQuoteChanged?: () => void;
};
type WalletReadyInput = Omit<WalletCheckoutInput, "walletAddress"> & {
  walletAddress: string;
};
type Dependencies = {
  attempt: PaymentAttempt;
  ensurePaymentIntent: EnsurePaymentIntent;
  checkBeforePaying: () => Promise<boolean>;
  scanFlow: { hasPendingScan: () => boolean; resumeScan: () => void };
  setError: Dispatch<SetStateAction<string | null>>;
  setPaymentError: (message: string) => void;
  setEligibilityStatus: Dispatch<SetStateAction<EligibilityStatus>>;
  setLoading: Dispatch<SetStateAction<boolean>>;
  setPaymentStage: Dispatch<SetStateAction<PaymentStage>>;
  setIntentId: Dispatch<SetStateAction<string | null>>;
  setCheckoutQuote: Dispatch<
    SetStateAction<
      | import("../../createPaymentIntent").PaymentIntentResponse["breakdown"]
      | null
    >
  >;
  completeConfirmedCheckout: (
    order: CompletedOrder,
    onSuccess?: () => void,
  ) => void;
  showToast: (message: string, severity: string) => void;
};

export function useWalletPayment(dependencies: Dependencies) {
  const pay = async (input: WalletCheckoutInput): Promise<void> => {
    const { walletAddress, validationError } = input;
    const { attempt } = dependencies;
    if (attempt.submissionRef.current) return;
    dependencies.setError(null);
    if (!(await dependencies.checkBeforePaying())) return;
    if (dependencies.scanFlow.hasPendingScan()) {
      dependencies.setPaymentError(
        "Your QR payment is still active or being checked. Reopen it before starting another payment.",
      );
      dependencies.scanFlow.resumeScan();
      return;
    }
    if (!walletAddress) {
      dependencies.setPaymentError("Please connect your wallet first.");
      return;
    }
    if (validationError) {
      dependencies.setPaymentError(validationError);
      return;
    }
    const walletId = getStoredWalletId();
    if (!walletId) {
      dependencies.setPaymentError("Please connect your wallet first.");
      return;
    }
    if (attempt.submissionRef.current) return;
    attempt.submissionRef.current = true;
    dependencies.setLoading(true);
    dependencies.setPaymentStage("preparing");

    let provider: Awaited<ReturnType<typeof ensureConnected>>;
    try {
      provider = await ensureConnected(walletId, walletAddress);
    } catch (caughtError) {
      const error = asPaymentError(caughtError);
      if (
        error.message === "wallet_account_mismatch" ||
        error.message === "wallet_not_installed"
      ) {
        clearStoredWallet();
      }
      dependencies.setPaymentError(
        error.message === "wallet_account_mismatch"
          ? "Your wallet's active account has changed. Please reconnect and try again."
          : "Please connect your wallet first.",
      );
      dependencies.setLoading(false);
      dependencies.setPaymentStage(null);
      attempt.submissionRef.current = false;
      return;
    }

    await performWalletPayment(
      { ...input, walletAddress },
      provider,
      dependencies,
    );
  };
  return pay;
}

async function performWalletPayment(
  input: WalletReadyInput,
  provider: Awaited<ReturnType<typeof ensureConnected>>,
  dependencies: Dependencies,
): Promise<void> {
  const {
    products,
    customer,
    detectedCountry,
    walletAddress,
    paymentMethod,
    onQuoteChanged,
    onSuccess,
  } = input;
  const { attempt } = dependencies;
  let signatureToVerify: string | null = null;
  let attemptedIntentId: string | null = null;
  let registrationRefused = false;
  try {
    const solanaConnection = await createSolanaConnection();
    const ensured = await dependencies.ensurePaymentIntent({
      products,
      customer,
      detectedCountry,
      walletAddress,
      paymentMethod,
      onQuoteChanged,
    });
    if (!ensured) return;
    const { intentId, quote } = ensured;
    attemptedIntentId = intentId;

    let built = attempt.builtTransactionRef.current;
    if (built?.intentId !== intentId) {
      const response = await makePaymentsRequest.post(
        "/webthree/build-payment-transaction",
        { intentId, walletAddress, paymentMethod, feeMode: "buyer" },
      );
      built = { intentId, ...response.data };
      attempt.builtTransactionRef.current = built;
    }
    if (!built) throw new Error("Could not prepare the payment transaction.");
    const currentOrderId = built.orderId;
    dependencies.setEligibilityStatus("approved");
    dependencies.setPaymentStage("wallet");
    const { signature } = await signSendConfirm(
      solanaConnection,
      provider,
      built.transaction,
      {
        onRejected: () => clearPendingPayment("checkout"),
        onSignature: async (signature, latestBlockhash) => {
          try {
            await makePaymentsRequest.post(
              "/webthree/register-payment-attempt",
              {
                intentId,
                signature,
                blockhash: latestBlockhash.blockhash,
                lastValidBlockHeight: latestBlockhash.lastValidBlockHeight,
                walletAddress,
                paymentMethod,
              },
            );
          } catch (registerError) {
            registrationRefused =
              asPaymentError(registerError).response?.status === 400;
            throw registerError;
          }
          savePendingPayment("checkout", {
            intentId,
            signature,
            lastValidBlockHeight: latestBlockhash.lastValidBlockHeight,
            checkoutToken: attempt.checkoutTokenRef.current,
            walletAddress,
            paymentMethod,
          });
          dependencies.setPaymentStage("confirming");
        },
        onRetry: () =>
          dependencies.showToast(
            "That approval took a little long. Retrying…",
            "info",
          ),
      },
    );
    attempt.builtTransactionRef.current = null;
    signatureToVerify = signature;
    dependencies.setPaymentStage("verifying");
    const verification = await verifyPaymentWithRetry({
      intentId,
      signature,
      walletAddress,
      paymentMethod,
    });
    if (!verification.data?.success) {
      dependencies.setPaymentError(
        "Your payment may have been sent and is still being checked. Please do not pay again yet.",
      );
      return;
    }

    const paidAmount = [verification.data.totalPaid, built.breakdown?.total]
      .map(Number)
      .find((amount) => Number.isFinite(amount) && amount > 0);
    const order: CompletedOrder = {
      intentId,
      checkoutToken: attempt.checkoutTokenRef.current as string,
      orderId: currentOrderId,
      date: new Date(),
      paymentMethod,
      txSignature: signature,
      walletAddress,
      customer: { ...customer, country: detectedCountry },
      items: products.map((product) => ({
        productId: product.id,
        title: product.title,
        eventStage: product.eventStage || null,
        admissionKind: product.admissionKind || null,
        cinema: product.cinema || null,
        ...(product.seatIds?.length ? { seatIds: product.seatIds } : {}),
        eventDate: product.eventDate || null,
        quantity: product.quantity,
        unitPriceUsdc: product.price,
      })),
      totals: {
        subtotal: quote?.netAmount ?? netAmount(products),
        vat: quote?.vatAmount ?? vatAmount(products),
        fee: quote?.transactionFee ?? transactionFee(products),
        total: quote?.total ?? totalAmount(products),
      },
      ...(paidAmount === undefined ? {} : { paidAmount }),
    };
    dependencies.completeConfirmedCheckout(order, onSuccess);
  } catch (caughtError) {
    await handleWalletPaymentError(
      caughtError,
      {
        signatureToVerify,
        attemptedIntentId,
        registrationRefused,
        paymentMethod,
      },
      dependencies,
    );
  } finally {
    dependencies.setLoading(false);
    dependencies.setPaymentStage(null);
    attempt.submissionRef.current = false;
  }
}
