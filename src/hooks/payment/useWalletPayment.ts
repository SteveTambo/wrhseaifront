import type { Dispatch, SetStateAction } from "react";
import i18n from "../../i18n";
import { createSolanaConnection } from "../../lib/solanaConnection";
import { asPaymentError } from "../../lib/paymentTypes";
import { makePaymentsRequest } from "../../makePaymentsRequest";
import {
  connectPaymentWallet,
  walletConnectionFailureMessage,
} from "./walletConnection";
import {
  totalAmount,
  transactionFee,
  vatAmount,
  netAmount,
} from "../../lib/orderTotals";
import { createPaymentAttempt } from "../../lib/checkout/paymentAttempt";
import { usePaymentIntent } from "./usePaymentIntent";
import { handleWalletPaymentError } from "./walletPaymentErrors";
import { executeSolanaIntentPayment } from "./executeSolanaIntentPayment";
import type { ToastType } from "../../lib/toastStore";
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
  ) => void | Promise<boolean>;
  showToast: (message: string, severity: ToastType) => void;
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
        i18n.t("ui.useWalletPayment.yourQrPaymentIsStill"),
      );
      dependencies.scanFlow.resumeScan();
      return;
    }
    if (!walletAddress) {
      dependencies.setPaymentError(
        i18n.t("ui.useWalletPayment.pleaseConnectYourWalletFirst"),
      );
      return;
    }
    if (validationError) {
      dependencies.setPaymentError(validationError);
      return;
    }
    if (attempt.submissionRef.current) return;
    attempt.submissionRef.current = true;
    dependencies.setLoading(true);
    dependencies.setPaymentStage("preparing");
    let provider: Awaited<ReturnType<typeof connectPaymentWallet>>;
    try {
      provider = await connectPaymentWallet(walletAddress);
    } catch (caughtError) {
      dependencies.setPaymentError(walletConnectionFailureMessage(caughtError));
      dependencies.setLoading(false);
      dependencies.setPaymentStage(null);
      attempt.submissionRef.current = false;
      return;
    }
    if (!provider) {
      dependencies.setPaymentError(
        i18n.t("ui.useWalletPayment.pleaseConnectYourWalletFirst"),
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
  provider: NonNullable<Awaited<ReturnType<typeof connectPaymentWallet>>>,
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
  let buildRefused = false;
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
      let response;
      try {
        response = await makePaymentsRequest.post(
          "/webthree/build-payment-transaction",
          { intentId, walletAddress, paymentMethod, feeMode: "buyer" },
        );
      } catch (buildError) {
        buildRefused = asPaymentError(buildError).response?.status === 400;
        throw buildError;
      }
      built = { intentId, ...response.data };
      attempt.builtTransactionRef.current = built;
    }
    if (!built)
      throw new Error(i18n.t("ui.useWalletPayment.couldNotPrepareThePayment"));
    const currentOrderId = built.orderId;
    dependencies.setEligibilityStatus("approved");
    dependencies.setPaymentStage("wallet");
    const makeCompletedOrder = (
      signature: string,
      paidAmount?: number,
    ): CompletedOrder => ({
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
        ...(product.size ? { size: product.size } : {}),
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
    });
    const { confirmation, verification } = await executeSolanaIntentPayment({
      connection: solanaConnection,
      provider,
      transaction: built.transaction,
      flow: "checkout",
      intentId,
      walletAddress,
      paymentMethod,
      checkoutToken: attempt.checkoutTokenRef.current,
      checkoutOrder: (signature) => {
        const order = makeCompletedOrder(signature);
        return { ...order, date: order.date.toISOString() };
      },
      onRegistrationRefused: (refused) => {
        registrationRefused = refused;
      },
      onRegistered: () => dependencies.setPaymentStage("confirming"),
      onSigned: ({ signature }) => {
        attempt.builtTransactionRef.current = null;
        signatureToVerify = signature;
        dependencies.setPaymentStage("verifying");
      },
      onRetry: () =>
        dependencies.showToast(
          i18n.t("ui.useWalletPayment.thatApprovalTookALittle"),
          "info",
        ),
    });
    const { signature } = confirmation;
    if (!verification.data?.success) {
      dependencies.setPaymentError(
        i18n.t("ui.useWalletPayment.yourPaymentMayHaveBeen"),
      );
      return;
    }

    const paidAmount = [verification.data.totalPaid, built.breakdown?.total]
      .map(Number)
      .find((amount) => Number.isFinite(amount) && amount > 0);
    const order = makeCompletedOrder(signature, paidAmount);
    dependencies.completeConfirmedCheckout(order, onSuccess);
  } catch (caughtError) {
    await handleWalletPaymentError(
      caughtError,
      {
        signatureToVerify,
        attemptedIntentId,
        registrationRefused,
        buildRefused,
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
