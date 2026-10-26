import type { Dispatch, SetStateAction } from "react";
import i18n from "../../i18n";
import { createScanCheckout } from "../../lib/checkoutScan";
import type { PendingCheckoutScan } from "../../lib/checkoutScan";
import { cancelCheckoutScan } from "../../api/scanCancelApi";
import { clearCinemaCheckoutAttempt } from "../../lib/cinemaCheckoutAttempt";
import {
  netAmount,
  totalAmount,
  transactionFee,
  vatAmount,
} from "../../lib/orderTotals";
import type { PaymentIntentResponse } from "../../createPaymentIntent";
import type { createPaymentAttempt } from "../../lib/checkout/paymentAttempt";
import type { CheckoutInput, PaymentMethod } from "./types";

type ScanFlow = {
  scan: unknown;
  scanWaiting: boolean;
  startScan: (
    create: () => Promise<PendingCheckoutScan | null>,
  ) => Promise<void>;
  resumeScan: () => void;
  cancelScan: () => void;
  releaseScan: (
    cancelRemote?: (
      pending: PendingCheckoutScan,
    ) => Promise<{ retired: boolean; reason?: string }>,
  ) => Promise<boolean>;
  cancelPending: (
    cancelRemote: (
      pending: PendingCheckoutScan,
    ) => Promise<{ retired: boolean; reason?: string }>,
  ) => Promise<boolean>;
  hasPendingScan: () => boolean;
};
type Quote = PaymentIntentResponse["breakdown"] | null;
type EnsuredIntent = {
  intentId: string;
  quote: Quote;
  expiresAt?: string;
};
type Dependencies = {
  attempt: ReturnType<typeof createPaymentAttempt>;
  scanFlow: ScanFlow;
  checkBeforePaying: () => Promise<boolean>;
  ensurePaymentIntent: (input: {
    products: CheckoutInput["products"];
    customer: CheckoutInput["customer"];
    detectedCountry: string | undefined;
    walletAddress: string | null;
    paymentMethod: PaymentMethod;
    onQuoteChanged?: () => void;
  }) => Promise<EnsuredIntent | null>;
  setError: Dispatch<SetStateAction<string | null>>;
  setPaymentError: (message: string) => void;
  setEligibilityStatus: Dispatch<
    SetStateAction<"checking" | "approved" | "not_eligible" | "error" | null>
  >;
  setIntentId: Dispatch<SetStateAction<string | null>>;
  setCheckoutQuote: Dispatch<SetStateAction<Quote>>;
};

export function useScanPayment(dependencies: Dependencies) {
  const { attempt, scanFlow } = dependencies;

  const scanPay = async ({
    products,
    customer,
    detectedCountry,
    paymentMethod,
    validationError,
    onQuoteChanged,
  }: CheckoutInput): Promise<void> => {
    if (attempt.submissionRef.current) return;
    dependencies.setError(null);
    if (!(await dependencies.checkBeforePaying())) return;
    if (scanFlow.hasPendingScan()) {
      scanFlow.resumeScan();
      return;
    }
    if (validationError) {
      dependencies.setPaymentError(validationError);
      return;
    }
    await scanFlow.startScan(async () => {
      const ensured = await dependencies.ensurePaymentIntent({
        products,
        customer,
        detectedCountry,
        walletAddress: null,
        paymentMethod,
        onQuoteChanged,
      });
      if (!ensured) return null;
      const { intentId, quote } = ensured;
      const expiresAt =
        ensured.expiresAt ||
        (await (await createScanCheckout()).checkout.getPaymentIntent(intentId))
          .expiresAt;
      if (!Number.isFinite(Date.parse(expiresAt))) {
        throw new Error(
          i18n.t("ui.useScanPayment.checkoutExpiryWasNotReturned"),
        );
      }
      dependencies.setEligibilityStatus(null);
      const checkoutToken = attempt.checkoutTokenRef.current;
      if (!checkoutToken)
        throw new Error(
          i18n.t("ui.useScanPayment.checkoutAccessWasNotReturned"),
        );
      return {
        intentId,
        checkoutToken,
        paymentMethod,
        expiresAt,
        quote,
        order: {
          intentId,
          checkoutToken,
          orderId: intentId,
          date: new Date().toISOString(),
          paymentMethod,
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
        },
      };
    });
  };

  const newScan = async (): Promise<boolean> => {
    scanFlow.cancelScan();
    // Retired at the payment service first, so the new code is ready at once.
    if (
      !(await scanFlow.releaseScan((pending: PendingCheckoutScan) =>
        cancelCheckoutScan(pending.checkoutToken),
      ))
    )
      return false;
    clearCinemaCheckoutAttempt();
    dependencies.setIntentId(null);
    dependencies.setCheckoutQuote(null);
    attempt.reset();
    dependencies.setError(null);
    return true;
  };

  // Cancels the QR at once (when the payment service agrees) so the buyer can
  // choose another way to pay, instead of waiting for the code to expire.
  const cancelScanPayment = async (): Promise<boolean> => {
    if (
      !(await scanFlow.cancelPending((pending: PendingCheckoutScan) =>
        cancelCheckoutScan(pending.checkoutToken),
      ))
    )
      return false;
    clearCinemaCheckoutAttempt();
    dependencies.setIntentId(null);
    dependencies.setCheckoutQuote(null);
    attempt.reset();
    dependencies.setError(null);
    return true;
  };

  return { scanPay, newScan, cancelScanPayment };
}
