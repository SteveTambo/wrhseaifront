import type { Dispatch, SetStateAction } from "react";
import i18n from "../../i18n";
import type { AxiosError } from "axios";
import {
  createPaymentIntent,
  type PaymentIntentResponse,
} from "../../createPaymentIntent";
import { removeProduct, repriceCart } from "../../redux/cartReducer";
import { canonicalShoeSize } from "../../lib/shoeSizes";
import { totalAmount } from "../../lib/orderTotals";
import {
  cinemaCreationFingerprint,
  clearCinemaCheckoutAttempt,
  readCinemaCheckoutAttemptFor,
  saveCinemaCheckoutAttempt,
  CinemaCheckoutRecoveryError,
} from "../../lib/cinemaCheckoutAttempt";
import { getPaymentErrorMessage } from "../../lib/paymentError";
import { asPaymentError } from "../../lib/paymentTypes";
import { isUnstartedCheckoutRejection } from "../../lib/checkoutCreation";
import {
  cents,
  checkoutFingerprint,
} from "../../lib/checkout/checkoutFingerprint";
import { createPaymentAttempt } from "../../lib/checkout/paymentAttempt";
import type { CheckoutCustomer, CheckoutProduct, PaymentMethod } from "./types";

type EligibilityStatus =
  "checking" | "approved" | "not_eligible" | "error" | null;
type Quote = PaymentIntentResponse["breakdown"] | null;
type EnsureInput = {
  products: CheckoutProduct[];
  customer: CheckoutCustomer;
  detectedCountry: string | undefined;
  walletAddress: string | null;
  paymentMethod: PaymentMethod;
  onQuoteChanged?: () => void;
};
type DispatchAction = (action: { type: string; payload?: unknown }) => unknown;
type PaymentAttempt = ReturnType<typeof createPaymentAttempt>;
type Dependencies = {
  intentId: string | null;
  checkoutQuote: Quote;
  setIntentId: Dispatch<SetStateAction<string | null>>;
  setCheckoutQuote: Dispatch<SetStateAction<Quote>>;
  setEligibilityStatus: Dispatch<SetStateAction<EligibilityStatus>>;
  setPaymentError: (message: string) => void;
  dispatch: DispatchAction;
  attempt: PaymentAttempt;
};
type FreshIntentDependencies = Pick<
  Dependencies,
  | "setIntentId"
  | "setCheckoutQuote"
  | "setEligibilityStatus"
  | "setPaymentError"
  | "dispatch"
  | "attempt"
>;

export function usePaymentIntent(dependencies: Dependencies) {
  const ensurePaymentIntent = async (
    input: EnsureInput,
  ): Promise<{ intentId: string; quote: Quote; expiresAt?: string } | null> => {
    dependencies.setEligibilityStatus("checking");
    try {
      const fingerprint = checkoutFingerprint(
        input.products,
        input.customer,
        input.detectedCountry,
        input.paymentMethod,
        input.walletAddress,
      );
      let intentId = dependencies.intentId;
      let quote = dependencies.checkoutQuote;

      const expiresAt = Date.parse(
        dependencies.attempt.intentExpiryRef.current ?? "",
      );
      const expired = Number.isFinite(expiresAt) && expiresAt <= Date.now();
      if (
        intentId &&
        (expired || dependencies.attempt.reuseKeyFor(fingerprint) === null)
      ) {
        intentId = null;
        quote = null;
        dependencies.setIntentId(null);
        dependencies.setCheckoutQuote(null);
        clearIntentAttempt(dependencies.attempt);
        dependencies.attempt.intentExpiryRef.current = undefined;
      }

      if (!intentId) {
        const fresh = await createFreshIntent(input, fingerprint, dependencies);
        if (!fresh) return null;
        intentId = fresh.intentId;
        quote = fresh.quote;
      }

      return intentId
        ? {
            intentId,
            quote,
            expiresAt: dependencies.attempt.intentExpiryRef.current,
          }
        : null;
    } catch (caughtError) {
      return handleIntentError(input, caughtError, dependencies);
    }
  };
  return ensurePaymentIntent;
}

async function createFreshIntent(
  input: EnsureInput,
  fingerprint: string,
  dependencies: FreshIntentDependencies,
): Promise<{ intentId: string; quote: Quote } | null> {
  const { products, customer, detectedCountry, walletAddress, paymentMethod } =
    input;
  const attempt = dependencies.attempt;
  const cinemaCheckout = products.some(
    (product) => product.admissionKind === "CINEMA",
  );
  const request = {
    cinemaCheckout,
    customer: { ...customer, country: detectedCountry },
    lineItems: products.map((product) => ({
      productId: product.id,
      title: product.title,
      unitPriceUsdc: product.price,
      quantity: product.quantity,
      ...(product.size ? { size: product.size } : {}),
      isConsignment: !!product.isConsignment,
      supplierWallet: product.supplierWallet || undefined,
      ...(product.seatIds?.length ? { seatIds: product.seatIds } : {}),
    })),
    paymentMethod,
    walletAddress: walletAddress ?? undefined,
  };
  const previousCinema = readCinemaCheckoutAttemptFor(cinemaCheckout);

  if (previousCinema) {
    if (
      !cinemaCheckout ||
      previousCinema.fingerprint !== cinemaCreationFingerprint(request)
    ) {
      await createPaymentIntent({
        ...previousCinema.request,
        idempotencyKey: previousCinema.key,
      });
      dependencies.setEligibilityStatus(null);
      dependencies.setPaymentError(
        i18n.t("ui.usePaymentIntent.yourPreviousCinemaCheckoutStill"),
      );
      return null;
    }
    attempt.idempotencyKeyRef.current = previousCinema.key;
  }

  if (!attempt.idempotencyKeyRef.current) {
    attempt.idempotencyKeyRef.current = crypto.randomUUID();
  }
  if (cinemaCheckout && !previousCinema) {
    saveCinemaCheckoutAttempt(request, attempt.idempotencyKeyRef.current);
  }

  const intent = await createPaymentIntent({
    ...request,
    idempotencyKey: attempt.idempotencyKeyRef.current,
  });
  if (!intent.checkoutToken) {
    throw new Error(i18n.t("ui.usePaymentIntent.checkoutAccessWasNotReturned"));
  }
  attempt.intentExpiryRef.current = intent.expiresAt;
  attempt.checkoutTokenRef.current = intent.checkoutToken;
  attempt.checkoutFingerprintRef.current = fingerprint;
  attempt.builtTransactionRef.current = intent.builtTransaction?.transaction
    ? { intentId: intent.intentId, ...intent.builtTransaction }
    : null;
  const quote = intent.breakdown || null;
  dependencies.setIntentId(intent.intentId);
  dependencies.setCheckoutQuote(quote);

  if (!catalogMatches(products, intent.catalogItems)) {
    dependencies.setPaymentError(
      i18n.t("ui.usePaymentIntent.yourCartChangedDuringCheckout"),
    );
    dependencies.setIntentId(null);
    clearIntentAttempt(attempt);
    dependencies.setCheckoutQuote(null);
    return null;
  }

  const pricesChanged =
    intent.catalogItems?.some((item) => {
      const product = products.find(
        (candidate) =>
          String(candidate.id) === String(item.productId) &&
          (canonicalShoeSize(candidate.size ?? "") ??
            candidate.size ??
            null) === (canonicalShoeSize(item.size ?? "") ?? item.size ?? null),
      );
      return (
        cents(product?.price ?? item.unitPriceUsdc) !==
        cents(item.unitPriceUsdc)
      );
    }) ?? false;
  const quotedTotal = intent.breakdown?.total;
  const totalChanged =
    typeof quotedTotal === "number" &&
    Number.isFinite(quotedTotal) &&
    cents(quotedTotal) !== cents(totalAmount(products));

  if (pricesChanged || totalChanged) {
    if (pricesChanged && intent.catalogItems) {
      dependencies.dispatch(repriceCart(intent.catalogItems));
      const quotedById = new Map(
        intent.catalogItems.map((item) => [
          `${item.productId}:${canonicalShoeSize(item.size ?? "") ?? item.size ?? ""}`,
          item,
        ]),
      );
      attempt.checkoutFingerprintRef.current = checkoutFingerprint(
        products.map((product) => {
          const quoted = quotedById.get(
            `${product.id}:${canonicalShoeSize(product.size ?? "") ?? product.size ?? ""}`,
          );
          return {
            ...product,
            title: quoted?.title ?? product.title,
            price: quoted?.unitPriceUsdc ?? product.price,
          };
        }),
        customer,
        detectedCountry,
        paymentMethod,
        walletAddress,
      );
    }
    dependencies.setEligibilityStatus(null);
    dependencies.setPaymentError(
      i18n.t("ui.usePaymentIntent.pricesOrFeesChangedReview"),
    );
    input.onQuoteChanged?.();
    return null;
  }

  return { intentId: intent.intentId, quote };
}

function catalogMatches(
  products: CheckoutProduct[],
  catalogItems: PaymentIntentResponse["catalogItems"],
): boolean {
  if (!catalogItems) return true;
  if (catalogItems.length !== products.length) return false;
  return catalogItems.every((item) => {
    const product = products.find(
      (candidate) =>
        String(candidate.id) === String(item.productId) &&
        (canonicalShoeSize(candidate.size ?? "") ?? candidate.size ?? null) ===
          (canonicalShoeSize(item.size ?? "") ?? item.size ?? null),
    );
    return product !== undefined && product.quantity === item.quantity;
  });
}

function clearIntentAttempt(attempt: PaymentAttempt): void {
  attempt.idempotencyKeyRef.current = null;
  attempt.checkoutTokenRef.current = null;
  attempt.checkoutFingerprintRef.current = null;
  attempt.builtTransactionRef.current = null;
}

function handleIntentError(
  input: EnsureInput,
  caughtError: unknown,
  dependencies: FreshIntentDependencies,
): null {
  const error = asPaymentError(caughtError);
  console.error("Payment intent error:", error);
  dependencies.setEligibilityStatus(null);
  const unavailable = error.response?.data?.error;
  if (
    unavailable?.code === "CHECKOUT_PRODUCT_UNAVAILABLE" &&
    Array.isArray(unavailable.details?.productIds)
  ) {
    const unavailableIds = new Set(unavailable.details.productIds.map(String));
    const gone = input.products.filter((item) =>
      unavailableIds.has(String(item.id)),
    );
    gone.forEach((item) => dependencies.dispatch(removeProduct(item.id)));
    clearCinemaCheckoutAttempt();
    dependencies.setIntentId(null);
    clearIntentAttempt(dependencies.attempt);
    dependencies.setPaymentError(
      gone.length === 1
        ? i18n.t("ui.usePaymentIntent.productNoLongerAvailable", {
            title: gone[0].title,
          })
        : i18n.t("ui.usePaymentIntent.someProductsInYourCart"),
    );
    input.onQuoteChanged?.();
    return null;
  }

  if (isUnstartedCheckoutRejection(caughtError)) clearCinemaCheckoutAttempt();
  dependencies.setIntentId(null);
  clearIntentAttempt(dependencies.attempt);
  dependencies.setPaymentError(
    caughtError instanceof CinemaCheckoutRecoveryError
      ? caughtError.message
      : getPaymentErrorMessage(error as unknown as AxiosError),
  );
  return null;
}
