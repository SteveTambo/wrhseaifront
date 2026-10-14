// @ts-check

import { useRef, useState } from "react";
import { useDispatch } from "react-redux";
import { createSolanaConnection } from "../lib/solanaConnection";
import { removeItem, repriceCart, resetCart } from "../redux/cartReducer";
import { makePaymentsRequest } from "../makePaymentsRequest";
import { createPaymentIntent } from "../createPaymentIntent";
import { getPaymentErrorMessage } from "../lib/paymentError";
import { recordOrder } from "../api/storeApi";
import { showToast } from "../lib/toastStore";
import { requestWalletBalanceRefresh } from "../lib/walletBalanceEvents";
import { signSendConfirm } from "../lib/signSendConfirm";
import { verifyPaymentWithRetry } from "../lib/verifyPaymentWithRetry";
import { isIntentUnpaid } from "../lib/intentUnpaid";
import { asPaymentError } from "../lib/paymentTypes";
import { clearPendingPayment, savePendingPayment } from "../lib/pendingPayment";
import usePendingPaymentRecovery from "./usePendingPaymentRecovery";
import { isUnstartedCheckoutRejection } from "../lib/checkoutCreation";
import {
  cinemaCreationFingerprint,
  readCinemaCheckoutAttempt,
  saveCinemaCheckoutAttempt,
  clearCinemaCheckoutAttempt,
  CinemaCheckoutRecoveryError,
} from "../lib/cinemaCheckoutAttempt";
import useCheckoutScan from "./useCheckoutScan";
import { createScanCheckout } from "../lib/checkoutScan";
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
/** @typedef {CartProduct & { eventStage?: string|null, eventDate?: string|null, admissionKind?: string|null, seatIds?: string[], cinema?: import("../lib/cinema").CinemaDetails|null }} CheckoutProduct */
/** @typedef {import("../createPaymentIntent").PaymentIntentResponse} PaymentIntentResponse */
/** @typedef {Record<string, unknown>} CheckoutCustomer */
/** @typedef {"USDC"|"HBX"} PaymentMethod */
/** @typedef {{ intentId: string, checkoutToken: string, orderId: string, date: Date, paymentMethod: PaymentMethod, txSignature: string, walletAddress: string, customer: CheckoutCustomer, items: Array<{ productId: number|string, title: string, eventStage: string|null, eventDate?: string|null, quantity: number, unitPriceUsdc: number }>, totals: { subtotal: number, vat: number, fee: number, total: number }, paidAmount?: number, tickets?: unknown[], collectionCode?: string|null, store?: unknown }} CompletedOrder */
/** @typedef {{ tickets?: unknown[], collectionCode?: string, store?: unknown }} SavedOrderDetails */
/** @typedef {{ intentId: string, orderId: string, transaction: string, breakdown?: { total?: number } }} BuiltPaymentTransaction */
/** @typedef {{ products: CheckoutProduct[], customer: CheckoutCustomer, detectedCountry: string|undefined, walletAddress?: string|null, paymentMethod: PaymentMethod, validationError: string|null, onSuccess?: () => void, onQuoteChanged?: () => void }} CheckoutInput */

/** @param {number|string} amount */
const cents = (amount) => Math.round(Number(amount) * 100);

/**
 * @param {CheckoutProduct[]} products
 * @param {CheckoutCustomer} customer
 * @param {string|undefined} country
 * @param {PaymentMethod} paymentMethod
 * @param {string|null|undefined} walletAddress an intent and its built
 *   transaction are made for one wallet, so another wallet needs a new intent
 */
const checkoutFingerprint = (
  products,
  customer,
  country,
  paymentMethod,
  walletAddress,
) =>
  JSON.stringify({
    items: products
      .map(({ id, title, quantity, price, seatIds }) => ({
        id: String(id),
        title,
        quantity,
        price: cents(price),
        ...(seatIds?.length ? { seatIds: [...seatIds].sort() } : {}),
      }))
      .sort((a, b) => a.id.localeCompare(b.id)),
    customer: { ...customer, country },
    paymentMethod,
    walletAddress: walletAddress ?? null,
  });

/**
 * Buyer-paid checkout: create the intent, build and sign the transaction,
 * confirm it, verify settlement, then record the order.
 *
 */
export default function usePaymentFlow() {
  const dispatch = useDispatch();

  const [loading, setLoading] = useState(false);
  // Where a wallet payment is, so the dialog can show progress after the
  // buyer leaves for their wallet app and comes back: "preparing" (intent and
  // transaction), "wallet" (waiting for approval), "confirming" (signed and
  // sent, waiting on Solana) and "verifying" (the payment service is checking
  // every leg). null when no wallet payment is running.
  const [paymentStage, setPaymentStage] = useState(
    /** @type {"preparing"|"wallet"|"confirming"|"verifying"|null} */ (null),
  );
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
  const intentExpiryRef = useRef(/** @type {string|undefined} */ (undefined));

  /** @param {string} message */
  const setPaymentError = (message) => {
    setError(message);
    showToast(message, "error");
  };

  const checkBeforePaying = usePendingPaymentRecovery({
    flow: "checkout",
    submissionRef,
    completedMessage:
      "Your previous payment went through, so your cart has been cleared. Your receipt will be emailed to you. Please don't pay again.",
    // The cart outlives a reload but the intent doesn't, so without this the
    // same cart could be paid a second time under a fresh idempotency key.
    onCompleted: () => {
      clearCinemaCheckoutAttempt();
      dispatch(resetCart());
      setIntentId(null);
      setCheckoutQuote(null);
      idempotencyKeyRef.current = null;
      checkoutTokenRef.current = null;
      checkoutFingerprintRef.current = null;
      builtTransactionRef.current = null;
    },
    onDiscard: () => {
      setIntentId(null);
      setCheckoutQuote(null);
      idempotencyKeyRef.current = null;
      checkoutTokenRef.current = null;
      checkoutFingerprintRef.current = null;
      builtTransactionRef.current = null;
    },
    setError,
    showError: setPaymentError,
  });

  // Create or reuse the payment intent. The builder runs AML screening.
  /**
   * @param {{ products: CheckoutProduct[], customer: CheckoutCustomer, detectedCountry: string|undefined, walletAddress: string|null, paymentMethod: PaymentMethod, onQuoteChanged?: () => void }} input
   * @returns {Promise<{ intentId: string, quote: PaymentIntentResponse["breakdown"]|null, expiresAt?: string }|null>}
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
      // Returned with the id because pay() can't see the new state until the
      // next render.
      let currentQuote = checkoutQuote;
      const currentFingerprint = checkoutFingerprint(
        products,
        customer,
        detectedCountry,
        paymentMethod,
        walletAddress,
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
          // The API resolves the tenant from productId and strips it before
          // forwarding to the payment service.
          productId: p.id,
          title: p.title,
          unitPriceUsdc: p.price,
          quantity: p.quantity,
          isConsignment: !!p.isConsignment,
          supplierWallet: p.supplierWallet || undefined,
          ...(p.seatIds?.length ? { seatIds: p.seatIds } : {}),
        }));

        const cinemaCheckout = products.some(
          (p) => p.admissionKind === "CINEMA",
        );
        const request = {
          cinemaCheckout,
          customer: { ...customer, country: detectedCountry },
          lineItems,
          paymentMethod,
          walletAddress: walletAddress ?? undefined,
        };
        const previousCinema = readCinemaCheckoutAttempt();
        if (previousCinema) {
          if (
            !cinemaCheckout ||
            previousCinema.fingerprint !== cinemaCreationFingerprint(request)
          ) {
            // Recover only the original draft: a changed cart must never take another hold.
            // A released draft returns an explicit inventory verdict, allowing the next retry.
            await createPaymentIntent({
              ...previousCinema.request,
              idempotencyKey: previousCinema.key,
            });
            setEligibilityStatus(null);
            setPaymentError(
              "Your previous cinema checkout still holds its seats. Restore its original cart and customer, or wait for confirmed release before starting another checkout.",
            );
            return null;
          }
          idempotencyKeyRef.current = previousCinema.key;
        }
        if (!idempotencyKeyRef.current) {
          idempotencyKeyRef.current = crypto.randomUUID();
        }
        if (cinemaCheckout && !previousCinema)
          saveCinemaCheckoutAttempt(request, idempotencyKeyRef.current);
        const intent = await createPaymentIntent({
          ...request,
          idempotencyKey: idempotencyKeyRef.current,
        });
        currentIntentId = intent.intentId;
        intentExpiryRef.current = intent.expiresAt;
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
              walletAddress,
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
        ? {
            intentId: currentIntentId,
            quote: currentQuote,
            expiresAt: intentExpiryRef.current,
          }
        : null;
    } catch (caughtError) {
      const err = asPaymentError(caughtError);
      console.error("Payment intent error:", err);
      setEligibilityStatus(null);
      // The cart outlives the products in it: a seller's deleted listing, or a
      // deleted store, stays in a saved cart. Drop those lines and say so.
      const unavailable = err.response?.data?.error;
      if (
        unavailable?.code === "CHECKOUT_PRODUCT_UNAVAILABLE" &&
        Array.isArray(unavailable.details?.productIds)
      ) {
        const goneIds = new Set(unavailable.details.productIds.map(String));
        const gone = products.filter((item) => goneIds.has(String(item.id)));
        gone.forEach((item) => dispatch(removeItem(item.id)));
        clearCinemaCheckoutAttempt();
        setIntentId(null);
        idempotencyKeyRef.current = null;
        checkoutTokenRef.current = null;
        checkoutFingerprintRef.current = null;
        builtTransactionRef.current = null;
        setPaymentError(
          gone.length === 1
            ? `${gone[0].title} is no longer available and was removed from your cart.`
            : "Some products in your cart are no longer available and were removed.",
        );
        onQuoteChanged?.();
        return null;
      }
      // Cinema holds precede the provider call. An uncertain response must keep
      // its durable browser key; only a definite rejection/release may discard it.
      if (isUnstartedCheckoutRejection(caughtError))
        clearCinemaCheckoutAttempt();
      setIntentId(null);
      idempotencyKeyRef.current = null;
      checkoutTokenRef.current = null;
      checkoutFingerprintRef.current = null;
      builtTransactionRef.current = null;
      // wrhseapi errors are { message }; proxied payment-service errors are
      // { error: { message } }.
      setPaymentError(
        caughtError instanceof CinemaCheckoutRecoveryError
          ? caughtError.message
          : getPaymentErrorMessage(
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

  // Used by the success screen's "Retry saving order" button.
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

  /** @param {CompletedOrder} order @param {(() => void)|undefined} [onSuccess] */
  const completeConfirmedCheckout = (order, onSuccess) => {
    clearCinemaCheckoutAttempt();
    setTxSignature(order.txSignature);
    setCheckoutQuote(null);
    setCompletedOrder(order);
    requestWalletBalanceRefresh();
    dispatch(resetCart());
    onSuccess?.();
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

  const scanFlow = useCheckoutScan({
    submissionRef,
    setLoading,
    showError: setPaymentError,
    onPaid: (pending, payment) => {
      setEligibilityStatus("approved");
      const paidAmount = Number(payment.verification.totalPaid);
      completeConfirmedCheckout({
        ...pending.order,
        date: new Date(pending.order.date),
        txSignature: payment.signature,
        walletAddress: payment.walletAddress,
        ...(Number.isFinite(paidAmount) && paidAmount > 0
          ? { paidAmount }
          : {}),
      });
    },
    recoverPaid: async (pending) => {
      const saved =
        /** @type {{ txSignature?: string, walletAddress?: string }} */ (
          await recordOrder({
            checkoutToken: pending.checkoutToken,
            externalOrderId: pending.intentId,
            productIds: pending.order.items.map((item) => item.productId),
            items: pending.order.items,
          })
        );
      if (!saved.txSignature || !saved.walletAddress)
        throw new Error("Order settlement is still finalizing.");
      return {
        signature: saved.txSignature,
        walletAddress: saved.walletAddress,
        verification: { success: true },
      };
    },
  });

  /** @param {CheckoutInput} input */
  const scanPay = async ({
    products,
    customer,
    detectedCountry,
    paymentMethod,
    validationError,
    onQuoteChanged,
  }) => {
    if (submissionRef.current) return;
    setError(null);
    if (!(await checkBeforePaying())) return;
    if (scanFlow.hasPendingScan()) {
      scanFlow.resumeScan();
      return;
    }
    if (validationError) {
      setPaymentError(validationError);
      return;
    }
    await scanFlow.startScan(async () => {
      const ensured = await ensurePaymentIntent({
        products,
        customer,
        detectedCountry,
        walletAddress: null,
        paymentMethod,
        onQuoteChanged,
      });
      if (!ensured) return null;
      const { intentId: currentIntentId, quote } = ensured;
      const expiresAt =
        ensured.expiresAt ||
        (
          await (
            await createScanCheckout()
          ).checkout.getPaymentIntent(currentIntentId)
        ).expiresAt;
      if (!Number.isFinite(Date.parse(expiresAt)))
        throw new Error("Checkout expiry was not returned.");
      setEligibilityStatus(null);
      return {
        intentId: currentIntentId,
        checkoutToken: /** @type {string} */ (checkoutTokenRef.current),
        paymentMethod,
        expiresAt,
        quote,
        order: {
          intentId: currentIntentId,
          checkoutToken: /** @type {string} */ (checkoutTokenRef.current),
          orderId: currentIntentId,
          date: new Date().toISOString(),
          paymentMethod,
          customer: { ...customer, country: detectedCountry },
          items: products.map((p) => ({
            productId: p.id,
            title: p.title,
            eventStage: p.eventStage || null,
            admissionKind: p.admissionKind || null,
            cinema: p.cinema || null,
            ...(p.seatIds?.length ? { seatIds: p.seatIds } : {}),
            eventDate: p.eventDate || null,
            quantity: p.quantity,
            unitPriceUsdc: p.price,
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

  const newScan = async () => {
    scanFlow.cancelScan();
    if (!(await scanFlow.releaseScan())) return false;
    clearCinemaCheckoutAttempt();
    setIntentId(null);
    setCheckoutQuote(null);
    idempotencyKeyRef.current = null;
    checkoutTokenRef.current = null;
    checkoutFingerprintRef.current = null;
    builtTransactionRef.current = null;
    setError(null);
    return true;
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
    if (submissionRef.current) return;
    setError(null);

    if (!(await checkBeforePaying())) return;
    if (scanFlow.hasPendingScan()) {
      setPaymentError(
        "Your QR payment is still active or being checked. Reopen it before starting another payment.",
      );
      scanFlow.resumeScan();
      return;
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
    setPaymentStage("preparing");

    // Reconfirm the account right before paying. Mobile Wallet Adapter may
    // need to reopen the wallet app after a restart.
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
      setPaymentStage(null);
      submissionRef.current = false;
      return;
    }

    let signatureToVerify = null;
    /** @type {string|null} */
    let attemptedIntentId = null;
    let registrationRefused = false;
    try {
      // This RPC only broadcasts and confirms; amounts are checked server-side.
      const solanaConnection = await createSolanaConnection();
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
      attemptedIntentId = currentIntentId;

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
      setPaymentStage("wallet");
      const { signature } = await signSendConfirm(
        solanaConnection,
        provider,
        serializedTransaction,
        {
          onRejected: () => clearPendingPayment("checkout"),
          onSignature: async (
            /** @type {string} */ signature,
            /** @type {{blockhash: string, lastValidBlockHeight: number}} */ latestBlockhash,
          ) => {
            try {
              await makePaymentsRequest.post(
                "/webthree/register-payment-attempt",
                {
                  intentId: currentIntentId,
                  signature,
                  blockhash: latestBlockhash.blockhash,
                  lastValidBlockHeight: latestBlockhash.lastValidBlockHeight,
                  walletAddress,
                  paymentMethod,
                },
              );
            } catch (registerError) {
              // Registration comes before the broadcast, so a refusal means
              // nothing was sent.
              registrationRefused =
                asPaymentError(registerError).response?.status === 400;
              throw registerError;
            }
            savePendingPayment("checkout", {
              intentId: currentIntentId,
              signature,
              lastValidBlockHeight: latestBlockhash.lastValidBlockHeight,
              checkoutToken: checkoutTokenRef.current,
              walletAddress,
              paymentMethod,
            });
            // The wallet has signed and the payment is about to be sent.
            setPaymentStage("confirming");
          },
          onRetry: () =>
            showToast("That approval took a little long. Retrying…", "info"),
        },
      );
      builtTransactionRef.current = null;

      signatureToVerify = signature;
      setPaymentStage("verifying");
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

      // What the payment service says was paid, in the currency paid in; the
      // transaction's own amount if the verification doesn't say.
      const paidAmount = [verifyRes.data?.totalPaid, built.breakdown?.total]
        .map(Number)
        .find((amount) => Number.isFinite(amount) && amount > 0);
      const items = products.map((p) => ({
        productId: p.id,
        title: p.title,
        eventStage: p.eventStage || null,
        admissionKind: p.admissionKind || null,
        cinema: p.cinema || null,
        ...(p.seatIds?.length ? { seatIds: p.seatIds } : {}),
        eventDate: p.eventDate || null,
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
        ...(paidAmount === undefined ? {} : { paidAmount }),
      };
      completeConfirmedCheckout(orderSnapshot, onSuccess);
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
        // Functional update: this closure predates the "checking" set above.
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
        registrationRefused &&
        attemptedIntentId &&
        (await isIntentUnpaid(attemptedIntentId))
      ) {
        // The intent expired (or was otherwise refused) before anything was
        // sent. Pressing Pay again would repeat the same refusal forever, so
        // the next press starts a fresh intent and attempt.
        setIntentId(null);
        setCheckoutQuote(null);
        checkoutTokenRef.current = null;
        idempotencyKeyRef.current = null;
        checkoutFingerprintRef.current = null;
        builtTransactionRef.current = null;
        setPaymentError(
          "That payment attempt expired. Press Pay again to start a fresh one.",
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
        // Prefer the server's message; fall back when it only sent the code.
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
      setPaymentStage(null);
      submissionRef.current = false;
    }
  };

  const reset = () => {
    scanFlow.cancelScan();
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
    paymentStage,
    error,
    eligibilityStatus,
    checkoutQuote,
    txSignature,
    completedOrder,
    orderRecordFailed,
    recordingOrder,
    pay,
    scan: scanFlow.scan,
    scanWaiting: scanFlow.scanWaiting,
    scanPay,
    cancelScan: scanFlow.cancelScan,
    resumeScan: scanFlow.resumeScan,
    hasPendingScan: scanFlow.hasPendingScan,
    newScan,
    retrySaveOrder,
    reset,
    // Same Alert + toast as pay(), for errors outside it (e.g. no wallet yet).
    showError: setPaymentError,
  };
}
