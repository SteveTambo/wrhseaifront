// @ts-check

import { useEffect, useRef, useState } from "react";
import { useDispatch } from "react-redux";
import { Connection } from "@solana/web3.js";
import { repriceCart, resetCart } from "../redux/cartReducer";
import { makePaymentsRequest } from "../makePaymentsRequest";
import { createPaymentIntent } from "../createPaymentIntent";
import { getPaymentErrorMessage } from "../lib/paymentError";
import { recordOrder } from "../api/storeApi";
import { showToast } from "../lib/toastStore";
import { requestWalletBalanceRefresh } from "../lib/walletBalanceEvents";
import { signSendConfirm } from "../lib/signSendConfirm";
import { verifyPaymentWithRetry } from "../lib/verifyPaymentWithRetry";
import { recoverPendingPayment } from "../lib/recoverPendingPayment";
import {
  clearPendingPayment,
  readPendingPayment,
  savePendingPayment,
} from "../lib/pendingPayment";
import {
  getSolanaClusterConfig,
  getSolanaWsEndpoint,
} from "../lib/solanaCluster";
import {
  getStoredWalletId,
  clearStoredWallet,
  ensureConnected,
} from "../walletProviders";
import {
  netAmount,
  vatAmount,
  transactionFee,
  totalAmount,
  USDC_TO_HBX_RATE,
} from "../lib/orderTotals";

/** @typedef {import("../lib/orderTotals").CartProduct} CartProduct */
/** @typedef {CartProduct & { eventStage?: string|null }} CheckoutProduct */
/** @typedef {import("../createPaymentIntent").PaymentIntentResponse} PaymentIntentResponse */
/** @typedef {Record<string, unknown>} CheckoutCustomer */
/** @typedef {"USDC"|"HBX"} PaymentMethod */
/** @typedef {{ intentId: string, checkoutToken: string, orderId: string, date: Date, paymentMethod: PaymentMethod, txSignature: string, walletAddress: string, customer: CheckoutCustomer, items: Array<{ productId: number|string, title: string, eventStage: string|null, quantity: number, unitPriceUsdc: number }>, totals: { subtotal: number, vat: number, fee: number, total: number }, tickets?: unknown[], collectionCode?: string|null, store?: unknown }} CompletedOrder */
/** @typedef {{ tickets?: unknown[], collectionCode?: string, store?: unknown }} SavedOrderDetails */
/** @typedef {{ intentId: string, orderId: string, transaction: string }} BuiltPaymentTransaction */
/** @typedef {Error & { code?: string|number, response?: import("axios").AxiosResponse<any>, paymentStage?: "sign"|"blockhash" }} PaymentError */

/** @param {unknown} error @returns {PaymentError} */
function asPaymentError(error) {
  if (error instanceof Error) return /** @type {PaymentError} */ (error);
  const errorLike =
    typeof error === "object" && error !== null
      ? /** @type {{ message?: unknown }} */ (error)
      : null;
  const normalized = new Error(
    typeof errorLike?.message === "string" ? errorLike.message : String(error),
  );
  if (errorLike) Object.assign(normalized, errorLike);
  return /** @type {PaymentError} */ (normalized);
}

/** @param {number|string} amount */
const cents = (amount) => Math.round(Number(amount) * 100);

/**
 * @param {CheckoutProduct[]} products
 * @param {CheckoutCustomer} customer
 * @param {string|undefined} country
 * @param {PaymentMethod} paymentMethod
 */
const checkoutFingerprint = (products, customer, country, paymentMethod) =>
  JSON.stringify({
    items: products
      .map(({ id, title, quantity, price }) => ({
        id: String(id),
        title,
        quantity,
        price: cents(price),
      }))
      .sort((a, b) => a.id.localeCompare(b.id)),
    customer: { ...customer, country },
    paymentMethod,
  });

/**
 * Orchestrates buyer-paid checkout: creates the tenant-scoped intent, gets
 * the transaction from the payment service, signs and confirms it, then
 * verifies settlement and records the order. Kept separate from the UI so
 * payment and recovery behavior can be tested independently.
 *
 * @returns {{
 *   loading: boolean,
 *   error: string|null,
 *   eligibilityStatus: 'checking'|'approved'|'not_eligible'|'error'|null,
 *   checkoutQuote: PaymentIntentResponse['breakdown']|null,
 *   txSignature: string|null,
 *   completedOrder: CompletedOrder|null,
 *   orderRecordFailed: boolean,
 *   recordingOrder: boolean,
 *   pay: (args: {
 *     products: CheckoutProduct[],
 *     customer: CheckoutCustomer,
 *     detectedCountry: string|undefined,
 *     walletAddress: string|null,
 *     paymentMethod: PaymentMethod,
 *     validationError: string|null,
 *     onSuccess?: () => void,
 *     onQuoteChanged?: () => void,
 *   }) => Promise<void>,
 *   retrySaveOrder: () => void,
 *   reset: () => void,
 *   showError: (message: string) => void,
 * }}
 */
export default function usePaymentFlow() {
  const dispatch = useDispatch();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(/** @type {string|null} */ (null));
  const [eligibilityStatus, setEligibilityStatus] = useState(
    /** @type {"checking"|"approved"|"not_eligible"|"error"|null} */ (null),
  );
  const [txSignature, setTxSignature] = useState(
    /** @type {string|null} */ (null),
  );
  // Preserve receipt details before resetCart clears the cart.
  const [completedOrder, setCompletedOrder] = useState(
    /** @type {CompletedOrder|null} */ (null),
  );
  // Record failures are shown after payment succeeds, on the success screen.
  const [orderRecordFailed, setOrderRecordFailed] = useState(false);
  // Downstream payment calls are scoped to this server-created intent.
  const [intentId, setIntentId] = useState(/** @type {string|null} */ (null));
  const [checkoutQuote, setCheckoutQuote] = useState(
    /** @type {PaymentIntentResponse["breakdown"]|null} */ (null),
  );
  // True from just before recordOrder until it settles.
  const [recordingOrder, setRecordingOrder] = useState(false);
  // Reuse the key while this attempt has a known intent and transaction.
  const idempotencyKeyRef = useRef(/** @type {string|null} */ (null));
  const checkoutTokenRef = useRef(/** @type {string|null} */ (null));
  const checkoutFingerprintRef = useRef(/** @type {string|null} */ (null));
  const builtTransactionRef = useRef(
    /** @type {BuiltPaymentTransaction|null} */ (null),
  );
  const submissionRef = useRef(false);

  useEffect(() => {
    let active = true;
    let checking = false;
    const check = async () => {
      if (checking || submissionRef.current || !readPendingPayment("checkout"))
        return;
      checking = true;
      try {
        const state = await recoverPendingPayment("checkout");
        if (!active || submissionRef.current) return;
        if (state === "completed") {
          requestWalletBalanceRefresh();
          setError(
            "Your previous payment completed. Check your orders before paying again.",
          );
        } else if (state === "expired" || state === "failed") {
          setIntentId(null);
          setCheckoutQuote(null);
          idempotencyKeyRef.current = null;
          checkoutTokenRef.current = null;
          checkoutFingerprintRef.current = null;
          builtTransactionRef.current = null;
          setError(
            "The previous transaction did not complete. You can try paying again.",
          );
        }
      } finally {
        checking = false;
      }
    };
    void check();
    const timer = setInterval(() => void check(), 15_000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  /** @param {string} message */
  const setPaymentError = (message) => {
    setError(message);
    showToast(message, "error");
  };

  // ─── Create or reuse the payment intent ──────────────────────────────────
  // The builder performs AML screening before returning a payable transaction.
  /**
   * @param {{ products: CheckoutProduct[], customer: CheckoutCustomer, detectedCountry: string|undefined, walletAddress: string|null, paymentMethod: PaymentMethod, onQuoteChanged?: () => void }} input
   * @returns {Promise<{ intentId: string, quote: PaymentIntentResponse["breakdown"]|null }|null>}
   */
  const ensurePaymentIntent = async ({
    products,
    customer,
    detectedCountry,
    walletAddress,
    paymentMethod,
    onQuoteChanged,
  }) => {
    setEligibilityStatus("checking");
    try {
      let currentIntentId = intentId; // reuse an existing intent on retry
      // Returned alongside the id: the checkoutQuote state set below isn't
      // visible to the calling pay() closure until the next render.
      let currentQuote = checkoutQuote;
      const currentFingerprint = checkoutFingerprint(
        products,
        customer,
        detectedCountry,
        paymentMethod,
      );
      if (
        currentIntentId &&
        checkoutFingerprintRef.current !== currentFingerprint
      ) {
        // A changed cart or customer must never pay an earlier intent.
        currentIntentId = null;
        currentQuote = null;
        setIntentId(null);
        setCheckoutQuote(null);
        checkoutTokenRef.current = null;
        idempotencyKeyRef.current = null;
        checkoutFingerprintRef.current = null;
        builtTransactionRef.current = null;
      }

      if (!currentIntentId) {
        const lineItems = products.map((p) => ({
          // apiwrhse resolves which tenant this order belongs to from
          // productId server-side (never trusts a tenantSlug the client
          // sends directly) — see webthree.createPaymentIntent and
          // src/utils/resolve-order-tenant.js on the API. Stripped
          // before the request is forwarded to ivanatenant.
          productId: p.id,
          title: p.title,
          unitPriceUsdc: p.price,
          quantity: p.quantity,
          isConsignment: !!p.isConsignment,
          supplierWallet: p.supplierWallet || undefined,
        }));

        if (!idempotencyKeyRef.current) {
          idempotencyKeyRef.current = crypto.randomUUID();
        }

        const intent = await createPaymentIntent({
          customer: { ...customer, country: detectedCountry },
          lineItems,
          paymentMethod,
          walletAddress: walletAddress ?? undefined,
          idempotencyKey: idempotencyKeyRef.current,
        });
        currentIntentId = intent.intentId;
        if (!intent.checkoutToken)
          throw new Error(
            "Checkout access was not returned. Refresh the app before paying.",
          );
        checkoutTokenRef.current = intent.checkoutToken;
        checkoutFingerprintRef.current = currentFingerprint;
        currentQuote = intent.breakdown || null;
        setIntentId(currentIntentId);
        setCheckoutQuote(currentQuote);
        if (intent.builtTransaction?.transaction) {
          builtTransactionRef.current = {
            intentId: currentIntentId,
            ...intent.builtTransaction,
          };
        }

        const catalogItems = intent.catalogItems;
        /** @type {Map<string, CartProduct>} */
        const currentById = new Map(
          products.map((item) => [String(item.id), item]),
        );
        if (catalogItems) {
          if (
            catalogItems.length !== products.length ||
            catalogItems.some(
              (item) =>
                !currentById.has(String(item.productId)) ||
                currentById.get(String(item.productId))?.quantity !==
                  item.quantity,
            )
          ) {
            setPaymentError(
              "Your cart changed during checkout. Close this checkout and review your cart before paying.",
            );
            setIntentId(null);
            idempotencyKeyRef.current = null;
            checkoutTokenRef.current = null;
            checkoutFingerprintRef.current = null;
            builtTransactionRef.current = null;
            setCheckoutQuote(null);
            return null;
          }
        }
        const pricesChanged =
          catalogItems?.some(
            (item) =>
              cents(
                currentById.get(String(item.productId))?.price ??
                  item.unitPriceUsdc,
              ) !== cents(item.unitPriceUsdc),
          ) ?? false;
        const quotedTotal = intent.breakdown?.total;
        const totalChanged =
          typeof quotedTotal === "number" &&
          Number.isFinite(quotedTotal) &&
          cents(quotedTotal) !== cents(totalAmount(products));
        if (pricesChanged || totalChanged) {
          if (pricesChanged && catalogItems) {
            dispatch(repriceCart(catalogItems));
            const quotedById = new Map(
              catalogItems.map((item) => [String(item.productId), item]),
            );
            checkoutFingerprintRef.current = checkoutFingerprint(
              products.map((item) => {
                const quoted = quotedById.get(String(item.id));
                return {
                  ...item,
                  title: quoted?.title ?? item.title,
                  price: quoted?.unitPriceUsdc ?? item.price,
                };
              }),
              customer,
              detectedCountry,
              paymentMethod,
            );
          }
          setEligibilityStatus(null);
          setPaymentError(
            "Prices or fees changed. Review the updated total before continuing.",
          );
          onQuoteChanged?.();
          return null;
        }
      }

      return currentIntentId
        ? { intentId: currentIntentId, quote: currentQuote }
        : null;
    } catch (caughtError) {
      const err = asPaymentError(caughtError);
      console.error("Payment intent error:", err);
      setEligibilityStatus(null);
      // If the response was lost after the server built a transaction, the
      // buyer cannot recover it after this call. A fresh Pay attempt starts
      // with a new intent and idempotency key.
      setIntentId(null);
      idempotencyKeyRef.current = null;
      checkoutTokenRef.current = null;
      checkoutFingerprintRef.current = null;
      builtTransactionRef.current = null;
      // wrhseapi's own create-payment-intent errors come back as
      // { message } (e.g. "no tenant payments key configured yet");
      // ivanaservertenant's upstream errors (proxied through unchanged)
      // use { error: { message } } — check both.
      setPaymentError(
        getPaymentErrorMessage(
          /** @type {import("axios").AxiosError} */ (
            /** @type {unknown} */ (err)
          ),
        ),
      );
      return null;
    }
  };

  /** @param {CompletedOrder|null} order @param {{manageBusy?: boolean}} [options] */
  const saveCompletedOrder = async (order, { manageBusy = true } = {}) => {
    if (!order) return false;
    if (manageBusy) setRecordingOrder(true);
    setOrderRecordFailed(false);
    try {
      const saved = /** @type {SavedOrderDetails} */ (
        await recordOrder({
          checkoutToken: order.checkoutToken,
          productIds: order.items.map((item) => item.productId),
          items: order.items,
          customer: order.customer,
          totalAmount: order.totals.total,
          hbxRate: USDC_TO_HBX_RATE,
          paymentMethod: order.paymentMethod,
          walletAddress: order.walletAddress,
          externalOrderId: order.orderId,
          txSignature: order.txSignature,
        })
      );
      setCompletedOrder((prev) =>
        prev
          ? {
              ...prev,
              tickets: saved?.tickets?.length ? saved.tickets : prev.tickets,
              collectionCode:
                saved?.collectionCode || prev.collectionCode || null,
              store: saved?.store || prev.store || null,
            }
          : prev,
      );
      return true;
    } catch (caughtError) {
      const err = asPaymentError(caughtError);
      console.error("Could not record order:", {
        status: err.response?.status,
      });
      setOrderRecordFailed(true);
      return false;
    } finally {
      if (manageBusy) setRecordingOrder(false);
    }
  };

  /** @param {CompletedOrder} order @param {{intentId: string, signature: string, walletAddress: string, paymentMethod: PaymentMethod}} payment @param {boolean} [alreadyVerified] */
  const finalizeConfirmedOrder = async (
    order,
    payment,
    alreadyVerified = false,
  ) => {
    setRecordingOrder(true);
    setOrderRecordFailed(false);
    try {
      if (!alreadyVerified) {
        const verified = await verifyPaymentWithRetry(payment);
        if (!verified.data?.success) {
          throw new Error(
            verified.data?.message || "Payment settlement is still finalizing.",
          );
        }
      }
      clearPendingPayment("checkout");
      await saveCompletedOrder(order, { manageBusy: false });
    } catch (error) {
      console.warn(
        "Payment confirmed; order finalization will retry:",
        error instanceof Error ? error.message : String(error),
      );
      setOrderRecordFailed(true);
    } finally {
      setRecordingOrder(false);
    }
  };

  // Re-runs saveCompletedOrder against the last completedOrder snapshot —
  // exposed for the success screen's "Retry saving order" action.
  const retrySaveOrder = () => {
    const order = completedOrder;
    if (!order) return;
    void finalizeConfirmedOrder(
      order,
      {
        intentId: order.intentId,
        signature: order.txSignature,
        walletAddress: order.walletAddress,
        paymentMethod: order.paymentMethod,
      },
      true,
    );
  };

  /**
   * @param {{ products: CheckoutProduct[], customer: CheckoutCustomer, detectedCountry: string|undefined, walletAddress: string|null, paymentMethod: PaymentMethod, validationError: string|null, onSuccess?: () => void, onQuoteChanged?: () => void }} input
   * @returns {Promise<void>}
   */
  const pay = async ({
    products,
    customer,
    detectedCountry,
    walletAddress,
    paymentMethod,
    validationError,
    onSuccess,
    onQuoteChanged,
  }) => {
    setError(null);

    if (readPendingPayment("checkout")) {
      const recovery = await recoverPendingPayment("checkout");
      if (recovery === "expired" || recovery === "failed") {
        setIntentId(null);
        idempotencyKeyRef.current = null;
        checkoutTokenRef.current = null;
        checkoutFingerprintRef.current = null;
        builtTransactionRef.current = null;
        setPaymentError(
          "The previous transaction did not complete. You can try paying again.",
        );
        return;
      }
      if (recovery === "completed") {
        requestWalletBalanceRefresh();
        setPaymentError(
          "Your previous payment completed. Check your orders before paying again.",
        );
        return;
      }
      if (recovery !== "none") {
        setPaymentError(
          "A previous payment is still being checked. Please wait before trying again.",
        );
        return;
      }
    }

    if (!walletAddress) {
      setPaymentError("Please connect your wallet first.");
      return;
    }
    if (validationError) {
      setPaymentError(validationError);
      return;
    }

    const walletId = getStoredWalletId();
    if (!walletId) {
      setPaymentError("Please connect your wallet first.");
      return;
    }

    if (submissionRef.current) return;
    submissionRef.current = true;

    setLoading(true);

    // Confirm the selected account immediately before payment. Mobile Wallet
    // Adapter may need to reopen the OS wallet after an app restart.
    let provider;
    try {
      provider = await ensureConnected(walletId, walletAddress);
    } catch (caughtError) {
      const err = asPaymentError(caughtError);
      if (
        err.message === "wallet_account_mismatch" ||
        err.message === "wallet_not_installed"
      ) {
        clearStoredWallet();
      }
      setPaymentError(
        err.message === "wallet_account_mismatch"
          ? "Your wallet's active account has changed. Please reconnect and try again."
          : "Please connect your wallet first.",
      );
      setLoading(false);
      submissionRef.current = false;
      return;
    }

    let signatureToVerify = null;
    try {
      // Create only when paying, before requesting a payable intent.
      // This RPC broadcasts/confirms; amounts are verified server-side.
      const solanaRpc = getSolanaClusterConfig().rpc;
      const solanaConnection = new Connection(solanaRpc, {
        commitment: "confirmed",
        wsEndpoint: getSolanaWsEndpoint(solanaRpc),
      });
      const ensured = await ensurePaymentIntent({
        products,
        customer,
        detectedCountry,
        walletAddress,
        paymentMethod,
        onQuoteChanged,
      });
      if (!ensured) {
        return;
      }
      const { intentId: currentIntentId, quote } = ensured;

      // Build once; retries may refresh the blockhash but never payment legs.
      let built = /** @type {BuiltPaymentTransaction|null} */ (
        builtTransactionRef.current
      );
      const reusedBuild = built?.intentId === currentIntentId;
      if (!reusedBuild) {
        const buildRes = await makePaymentsRequest.post(
          "/webthree/build-payment-transaction",
          {
            intentId: currentIntentId,
            walletAddress,
            paymentMethod,
            feeMode: "buyer",
          },
        );
        built = {
          intentId: currentIntentId,
          ...buildRes.data,
        };
        builtTransactionRef.current = built;
      }
      if (!built) throw new Error("Could not prepare the payment transaction.");
      const { orderId, transaction: serializedTransaction } = built;
      const currentOrderId = orderId;
      setEligibilityStatus("approved");
      const { signature } = await signSendConfirm(
        solanaConnection,
        provider,
        serializedTransaction,
        {
          onSignature: (
            /** @type {string} */ signature,
            /** @type {{lastValidBlockHeight: number}} */ latestBlockhash,
          ) =>
            savePendingPayment("checkout", {
              intentId: currentIntentId,
              signature,
              lastValidBlockHeight: latestBlockhash.lastValidBlockHeight,
              checkoutToken: checkoutTokenRef.current,
              walletAddress,
              paymentMethod,
            }),
          onRetry: () =>
            showToast("That approval took a little long. Retrying…", "info"),
        },
      );
      builtTransactionRef.current = null;

      signatureToVerify = signature;
      const verifyRes = await verifyPaymentWithRetry({
        intentId: currentIntentId,
        signature,
        walletAddress,
        paymentMethod,
      });
      if (!verifyRes.data?.success) {
        setPaymentError(
          "Your payment may have been sent and is still being checked. Please do not pay again yet.",
        );
        return;
      }

      setTxSignature(signature);
      requestWalletBalanceRefresh();
      const items = products.map((p) => ({
        productId: p.id,
        title: p.title,
        eventStage: p.eventStage || null,
        quantity: p.quantity,
        unitPriceUsdc: p.price,
      }));
      const orderSnapshot = {
        intentId: currentIntentId,
        checkoutToken: /** @type {string} */ (checkoutTokenRef.current),
        orderId: currentOrderId,
        date: new Date(),
        paymentMethod,
        txSignature: signature,
        walletAddress,
        customer: { ...customer, country: detectedCountry },
        items,
        totals: {
          subtotal: quote?.netAmount ?? netAmount(products),
          vat: quote?.vatAmount ?? vatAmount(products),
          fee: quote?.transactionFee ?? transactionFee(products),
          total: quote?.total ?? totalAmount(products),
        },
      };
      setCompletedOrder(orderSnapshot);
      dispatch(resetCart());
      onSuccess?.();
      void finalizeConfirmedOrder(
        orderSnapshot,
        {
          intentId: currentIntentId,
          signature,
          walletAddress,
          paymentMethod,
        },
        true,
      );
    } catch (caughtError) {
      const err = asPaymentError(caughtError);
      console.error("Payment error:", {
        status: err.response?.status,
        code: err.code,
      });

      if (err.response?.status === 403) {
        const message = getPaymentErrorMessage(
          /** @type {import("axios").AxiosError} */ (
            /** @type {unknown} */ (err)
          ),
        );
        setEligibilityStatus(
          /not eligible/i.test(message) ? "not_eligible" : "error",
        );
      } else {
        // Functional: this closure's eligibilityStatus predates the
        // "checking" that ensurePaymentIntent set during this attempt.
        setEligibilityStatus((status) =>
          status === "checking" ? null : status,
        );
      }

      if (signatureToVerify) {
        setPaymentError(
          "Your payment may have been sent and is still being checked. Please do not pay again yet.",
        );
        return;
      }

      if (
        paymentMethod === "HBX" &&
        err.response?.config?.url?.includes("build-payment-transaction")
      ) {
        setPaymentError(
          getPaymentErrorMessage(
            /** @type {import("axios").AxiosError} */ (
              /** @type {unknown} */ (err)
            ),
          ),
        );
        return;
      }

      const code = err.response?.data?.error?.details?.code;
      const serverMessage =
        err.response?.data?.error?.message ||
        err.response?.data?.message ||
        null;

      if (code === "INSUFFICIENT_SOL") {
        // Prefer the server's SOL balance details; keep this fallback for
        // responses that include the error code but no message.
        setPaymentError(
          serverMessage ||
            "Your wallet needs a small amount of SOL (about $0.01 worth) to cover the Solana network fee. Add some and try again.",
        );
      } else if (err.code === "SOLANA_TRANSACTION_FAILED") {
        clearPendingPayment("checkout");
        setPaymentError(
          "The transaction failed on the Solana network. No payment was completed.",
        );
      } else if (err.code === 4001) {
        setPaymentError("Transaction cancelled.");
      } else if (err.paymentStage === "sign") {
        setPaymentError("Could not sign the transaction. Please try again.");
      } else if (err.paymentStage === "blockhash") {
        setPaymentError("That approval took too long. Please try again.");
      } else if (serverMessage) {
        setPaymentError(serverMessage);
      } else {
        setPaymentError("Payment failed: " + (err.message || "Unknown error"));
      }
    } finally {
      setLoading(false);
      submissionRef.current = false;
    }
  };

  const reset = () => {
    setError(null);
    setTxSignature(null);
    setEligibilityStatus(null);
    setIntentId(null);
    setCheckoutQuote(null);
    setCompletedOrder(null);
    setOrderRecordFailed(false);
    setRecordingOrder(false);
    idempotencyKeyRef.current = null;
    checkoutTokenRef.current = null;
    checkoutFingerprintRef.current = null;
    builtTransactionRef.current = null;
  };

  return {
    loading,
    error,
    eligibilityStatus,
    checkoutQuote,
    txSignature,
    completedOrder,
    orderRecordFailed,
    recordingOrder,
    pay,
    retrySaveOrder,
    reset,
    // Surfaces a message the same way `pay` does (Alert + toast), for
    // checkout-adjacent errors that happen outside `pay` itself — e.g. no
    // wallet connected yet when the buyer tries to advance a step.
    showError: setPaymentError,
  };
}
