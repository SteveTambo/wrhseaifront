import { useCallback, useEffect, useRef, useState } from "react";
import { useDispatch } from "react-redux";
import { http } from "../api/httpClient";
import {
  evmIntentSchema,
  getEvmCheckoutStatus,
  type EvmIntent,
} from "../api/multichainApi";
import { recordOrder } from "../api/storeApi";
import { resetCart, repriceCart } from "../redux/cartReducer";
import { readPendingPayment } from "../lib/pendingPayment";
import {
  clearEvmAttempt,
  readEvmAttempt,
  saveEvmAttempt,
  type EvmAttempt,
} from "../lib/evmPending";
import { sendEvmTransfers, waitUntilWalletIdle } from "../lib/evmWallet";
import { isUnstartedCheckoutRejection } from "../lib/checkoutCreation";
import { readCinemaCheckoutAttempt } from "../lib/cinemaCheckoutAttempt";

type Product = {
  id: string | number;
  quantity: number;
  price: number;
  admissionKind?: string | null;
  seatIds?: string[];
};

export type Completed = {
  intentId: string;
  orderId: string;
  checkoutToken: string;
  date: Date;
  paymentMethod: "USDC";
  paymentChain: string;
  txSignature: string;
  walletAddress: string;
  customer: Record<string, unknown>;
  items: EvmIntent["catalogItems"];
  totals: { subtotal: number; vat: number; fee: number; total: number };
  tickets?: unknown[];
  collectionCode?: string | null;
  store?: unknown;
};
const messageFor = (error: unknown) =>
  error instanceof Error
    ? error.message
    : "Payment could not be checked. Retain the current attempt and retry.";

/**
 * The same four progress stages the Solana flow reports (see CartProcessingStep), so an EVM
 * payment shows the same animated screen. The flow's own wording is kept as the detail line.
 */
export type PaymentStage = "preparing" | "wallet" | "confirming" | "verifying";
export function evmPaymentStage(text: string | null): PaymentStage | null {
  if (!text) return null;
  if (/^Confirm payment/i.test(text)) return "wallet";
  if (/^Waiting for payment/i.test(text)) return "confirming";
  if (/^Checking (payment|whether)/i.test(text)) return "verifying";
  return "preparing";
}

export default function useEvmPaymentFlow() {
  const dispatch = useDispatch();
  const [loading, setLoading] = useState(false),
    [recordingOrder, setRecordingOrder] = useState(false);
  const [error, setError] = useState<string | null>(null),
    [stage, setStage] = useState<string | null>(null);
  const [completedOrder, setCompletedOrder] = useState<Completed | null>(null);
  const [quote, setQuote] = useState<EvmIntent["breakdown"] | null>(null);
  const [orderRecordFailed, setOrderRecordFailed] = useState(false);
  const busy = useRef(false);
  const recover = useCallback(
    async (
      attempt: EvmAttempt,
    ): Promise<"completed" | "expired" | "pending" | "rejected"> => {
      // Lost creation responses retry the SAME server attempt, even after a reload.
      if (attempt.unreadable)
        throw new Error(
          "Your saved payment could not be read. Restore browser storage or contact support before paying again.",
        );
      if (!attempt.intent) {
        let data;
        try {
          ({ data } = await http.post("/webthree/create-payment-intent", {
            ...attempt.request,
            idempotencyKey: attempt.key,
            // A replacement whose first request never got an answer must keep saying what it
            // replaces, or the engine refuses every retry while the old quote is still open.
            ...(attempt.replaces
              ? { replacesAttemptKey: attempt.replaces }
              : {}),
          }));
        } catch (error) {
          if (!isUnstartedCheckoutRejection(error)) throw error;
          clearEvmAttempt();
          setQuote(null);
          setError(messageFor(error));
          return "rejected";
        }
        attempt.intent = evmIntentSchema.parse(data);
        saveEvmAttempt(attempt);
      }
      const intent = attempt.intent;
      setQuote(intent.breakdown);
      const result = await getEvmCheckoutStatus(intent, attempt.signature);
      if (
        result.success === true &&
        result.status === "completed" &&
        result.signature
      ) {
        setRecordingOrder(true);
        setOrderRecordFailed(false);
        try {
          const saved = await recordOrder({
            checkoutToken: intent.checkoutToken,
            externalOrderId: intent.intentId,
            productIds: intent.catalogItems.map((item) => item.productId),
            items: intent.catalogItems,
            paymentMethod: "USDC",
          });
          const receipt: Completed = {
            intentId: intent.intentId,
            orderId: intent.intentId,
            checkoutToken: intent.checkoutToken,
            date: new Date(),
            paymentMethod: "USDC",
            paymentChain: intent.chain,
            txSignature: result.signature,
            walletAddress: result.walletAddress,
            customer: attempt.request.customer as Record<string, unknown>,
            items: intent.catalogItems,
            totals: {
              subtotal: intent.breakdown.netAmount,
              vat: intent.breakdown.vatAmount,
              fee: intent.breakdown.transactionFee,
              total: intent.breakdown.total,
            },
            ...saved,
          };
          clearEvmAttempt();
          setCompletedOrder(receipt);
          dispatch(resetCart());
          setStage(null);
          setError(null);
          return "completed";
        } catch (error) {
          setOrderRecordFailed(true);
          throw error;
        } finally {
          setRecordingOrder(false);
        }
      }
      if (
        result.status === "refunded" ||
        (result.safeToReplace === true && result.status === "expired")
      ) {
        clearEvmAttempt();
        setQuote(null);
        return "expired";
      }
      if (result.status === "underpaid")
        throw new Error(
          "This payment is closed and awaiting a refund. Contact the merchant; do not send more funds.",
        );
      return "pending";
    },
    [dispatch],
  );

  /** Never handed to the wallet: nothing can have been sent for it from this browser. */
  const neverOffered = (attempt: EvmAttempt) =>
    attempt.beforeWallet === true &&
    !attempt.signature &&
    !attempt.batch &&
    !Object.keys(attempt.sent || {}).length;

  /** An attempt that has run out of time, with nothing sent from here and nothing paid on chain. */
  const abandonable = async (attempt: EvmAttempt) => {
    if (
      !attempt.intent ||
      Date.parse(attempt.intent.expiresAt) > Date.now() ||
      attempt.signature ||
      attempt.batch ||
      Object.keys(attempt.sent || {}).length
    )
      return false;
    try {
      const progress = await getEvmCheckoutStatus(attempt.intent);
      return !progress.legs?.some((leg) => leg.paid);
    } catch {
      return false;
    }
  };

  const checkBeforeSwitch = async () => {
    if (busy.current) return false;
    const attempt = readEvmAttempt();
    if (!attempt) return true;
    busy.current = true;
    setLoading(true);
    try {
      const state = await recover(attempt);
      if (state === "pending")
        setError(
          "The previous payment is still active. Retry or wait for its confirmed expiry before changing chains.",
        );
      return state === "expired" || state === "rejected";
    } catch (error) {
      setError(messageFor(error));
      return false;
    } finally {
      busy.current = false;
      setLoading(false);
    }
  };

  useEffect(() => {
    const check = async () => {
      const attempt = readEvmAttempt();
      if (!attempt || busy.current) return;
      busy.current = true;
      try {
        await recover(attempt);
      } catch (error) {
        setError(messageFor(error));
      } finally {
        busy.current = false;
      }
    };
    void check();
    const timer = setInterval(() => void check(), 15000);
    return () => clearInterval(timer);
  }, [recover]);

  const pay = async ({
    products,
    customer,
    detectedCountry,
    walletAddress,
    paymentChain,
    validationError,
    onQuoteChanged,
  }: {
    products: Product[];
    customer: Record<string, unknown>;
    detectedCountry?: string;
    walletAddress?: string | null;
    paymentChain: string;
    validationError?: string | null;
    onQuoteChanged?: () => void;
  }) => {
    if (busy.current) return;
    if (validationError) {
      setError(validationError);
      return;
    }
    if (!walletAddress) {
      setError("Connect an EVM wallet before continuing.");
      return;
    }
    try {
      if (readCinemaCheckoutAttempt()) {
        setError(
          "Resolve the previous Solana cinema checkout before starting a payment on another chain.",
        );
        return;
      }
    } catch (error) {
      setError(messageFor(error));
      return;
    }
    if (readPendingPayment("checkout") || readPendingPayment("checkout-scan")) {
      setError(
        "Resolve the previous Solana payment before starting a payment on another chain.",
      );
      return;
    }
    busy.current = true;
    setLoading(true);
    setError(null);
    try {
      const request = {
        checkoutProtocol: 1,
        ...(products.some((p) => p.admissionKind === "CINEMA")
          ? { cinemaCheckout: true }
          : {}),
        customer: { ...customer, country: detectedCountry },
        lineItems: products.map((item) => ({
          productId: item.id,
          quantity: item.quantity,
          ...(item.seatIds?.length ? { seatIds: item.seatIds } : {}),
        })),
        walletAddress,
        paymentChain,
        paymentMethod: "USDC",
      };
      const fingerprint = JSON.stringify(request);
      let attempt = readEvmAttempt();
      // The attempt key of an unpaid quote this browser opened and an edited cart now replaces.
      // The engine closes that quote only for its own key and only if nothing was sent for it;
      // otherwise a cart with the same transfers would be refused until the old quote expired.
      let replaces: string | undefined;
      if (attempt) {
        const state = await recover(attempt);
        if (state === "completed") return;
        if (state === "expired" || state === "rejected") attempt = null;
        else if (await abandonable(attempt)) {
          // Past its time, and this browser never sent anything for it: nothing can be
          // in flight, so start a fresh quote instead of leaving the buyer stuck. The
          // engine retires the old unpaid intent when the new one is created.
          clearEvmAttempt();
          setQuote(null);
          attempt = null;
        } else if (
          attempt.fingerprint !== fingerprint &&
          neverOffered(attempt)
        ) {
          // Quoted but never handed to the wallet (typically a price change sent the buyer back
          // to review the cart): nothing was sent for it, so the edited cart gets a fresh quote.
          replaces = attempt.key;
          clearEvmAttempt();
          setQuote(null);
          attempt = null;
        } else if (attempt.fingerprint !== fingerprint) {
          setError(
            "Your previous payment is still in progress. Keep its original cart, chain and wallet to finish it; do not start a new payment.",
          );
          return;
        }
      }
      if (!attempt) {
        attempt = {
          key: crypto.randomUUID(),
          fingerprint,
          request,
          beforeWallet: true,
          ...(replaces ? { replaces } : {}),
        };
        saveEvmAttempt(attempt); // required before requesting a payable intent
        let data;
        try {
          ({ data } = await http.post("/webthree/create-payment-intent", {
            ...request,
            idempotencyKey: attempt.key,
            ...(attempt.replaces
              ? { replacesAttemptKey: attempt.replaces }
              : {}),
          }));
        } catch (error) {
          if (isUnstartedCheckoutRejection(error)) clearEvmAttempt();
          throw error;
        }
        attempt.intent = evmIntentSchema.parse(data);
        saveEvmAttempt(attempt);
        setQuote(attempt.intent.breakdown);
        const quoted = attempt.intent.catalogItems;
        if (
          quoted.some(
            (item) =>
              products.find((p) => String(p.id) === String(item.productId))
                ?.price !== item.unitPriceUsdc,
          )
        ) {
          dispatch(repriceCart(quoted));
          setError(
            "Prices changed. Review the updated total before continuing.",
          );
          onQuoteChanged?.();
          return;
        }
      }
      const intent = attempt.intent!;
      if (
        intent.chain !== paymentChain ||
        intent.payer.toLowerCase() !== walletAddress.toLowerCase()
      )
        throw new Error("This payment belongs to a different wallet or chain.");
      // Pay only the transfers the chain does not show yet, so resuming a part-paid
      // checkout, or retrying after a reload, never pays a leg twice.
      // A transfer that was broadcast but never answered shows up as a pending nonce; paying
      // again before it mines would pay that leg twice.
      setStage("Checking your wallet for unconfirmed payments");
      await waitUntilWalletIdle(walletAddress);
      const progress = await getEvmCheckoutStatus(intent, attempt.signature);
      if (progress.status === "completed" || progress.status === "confirming") {
        await recover(attempt);
        return;
      }
      if (progress.status !== "pending") {
        if (
          progress.status === "refunded" ||
          (progress.status === "expired" && progress.safeToReplace)
        ) {
          clearEvmAttempt();
          setQuote(null);
        }
        throw new Error(
          progress.status === "underpaid"
            ? "This payment is closed and awaiting a refund. Contact the merchant; do not send more funds."
            : "This payment is no longer payable. Recheck its status before trying again.",
        );
      }
      if (Date.parse(intent.expiresAt) <= Date.now())
        throw new Error(
          "This quote has expired. Wait for confirmed expiry before paying again.",
        );
      const unpaid = intent.transfers
        .map((_, index) => index)
        .filter((index) => !progress.legs?.[index]?.paid);
      if (unpaid.length) {
        // Saved before the wallet is asked: from here a transfer may be in flight, so the attempt
        // is never again replaced without the chain's proof.
        if (attempt.beforeWallet) {
          delete attempt.beforeWallet;
          saveEvmAttempt(attempt);
        }
        try {
          await sendEvmTransfers(
            intent,
            unpaid,
            attempt.sent || {},
            setStage,
            (index, hash) => {
              attempt.sent = { ...attempt.sent, [index]: hash };
              attempt.signature ??= hash;
              saveEvmAttempt(attempt);
            },
            {
              saved: attempt.batch,
              save: (batch) => {
                attempt.batch = batch;
                saveEvmAttempt(attempt);
              },
            },
          );
        } catch (error) {
          // A wallet can broadcast and then fail to answer. Unless the buyer simply
          // declined, look at the chain before letting them try again.
          const code = (error as { code?: number | string })?.code;
          // Only something that reached the wallet can have been paid.
          const nothingSent =
            (error as { notSent?: boolean })?.notSent === true;
          if (!nothingSent && code !== 4001 && code !== "ACTION_REJECTED") {
            setStage("Checking whether your payment went through");
            for (let count = 0; count < 5; count++) {
              await new Promise((resolve) => setTimeout(resolve, 2000));
              if (
                (await recover(attempt).catch(() => "pending")) === "completed"
              )
                return;
            }
          }
          throw error;
        }
      }
      setStage("Checking payment and settlement");
      for (let count = 0; count < 6; count++) {
        const state = await recover(attempt);
        if (state !== "pending") return;
        await new Promise((resolve) => setTimeout(resolve, 2000));
      }
      setError(
        "Payment is still being confirmed. We will recheck it automatically; do not pay again.",
      );
    } catch (error) {
      setError(messageFor(error));
    } finally {
      busy.current = false;
      setLoading(false);
      setStage(null);
    }
  };
  const retrySaveOrder = () => {
    void checkBeforeSwitch();
  };
  return {
    loading,
    error,
    eligibilityStatus: null,
    stage,
    // Non-null while a payment is in progress, like usePaymentFlow's paymentStage.
    paymentStage: loading ? (evmPaymentStage(stage) ?? "preparing") : null,
    recordingOrder,
    completedOrder,
    orderRecordFailed,
    txSignature: completedOrder?.txSignature || null,
    checkoutQuote: quote,
    pay,
    checkBeforeSwitch,
    retrySaveOrder,
    showError: setError,
    reset: () => {
      setError(null);
      setStage(null);
      setCompletedOrder(null);
    },
  };
}
