import { useRef, useState } from "react";
import { useDispatch } from "react-redux";
import { Connection, Transaction } from "@solana/web3.js";
import { repriceCart, resetCart } from "../redux/cartReducer";
import { makePaymentsRequest } from "../makePaymentsRequest";
import { createPaymentIntent } from "../createPaymentIntent";
import { getPaymentErrorMessage } from "../lib/paymentError";
import { recordOrder } from "../api/storeApi";
import { showToast } from "../lib/toastStore";
import { requestWalletBalanceRefresh } from "../lib/walletBalanceEvents";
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

// A built transaction's blockhash is only valid for ~150 slots (roughly
// 60-90s), and the gap between building it and broadcasting it is bounded
// by how long the buyer takes to approve in their wallet — which on
// Android, where returning from the wallet app can also pay for an MWA
// (re)authorization, can outlive that window.
//
// This used to be recovered by asking the backend to rebuild the whole
// transaction, because the platform's fee payer had signed the message and
// any change to it invalidated that signature. In the buyer-paid flow the
// buyer is the sole signer, so there's no such signature to protect: a
// stale blockhash is now fixed entirely on the client by dropping a fresh
// one into the SAME instructions and re-signing. The buyer still has to
// approve again, but the retry costs no server round trip and can't fail
// on a rebuild.
//
// The blockhash is refreshed before EVERY sign attempt, including the
// first — not just retries. build-payment-transaction's own round trip
// (AML check, several RPC calls, then getLatestBlockhash server-side) plus
// network transit back to the browser already spends part of the ~60-90s
// validity window before the buyer ever sees the approval screen, and a
// wallet simulates the transaction as part of showing that screen — so a
// hash that was stale on arrival can fail there, before
// sendRawTransaction ever runs. Fetching fresh right before every signing
// attempt removes that server-round-trip cost from the equation instead of
// only reacting to it after the fact.
const MAX_BLOCKHASH_RETRIES = 2;

const cents = (amount) => Math.round(Number(amount) * 100);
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

// web3.js surfaces an expired blockhash as a plain send error rather than a
// typed one, so this matches on the message. Also matches the wording
// wallets use for a failed pre-approval simulation (e.g. Phantom's "Failed
// to simulate the results of this request") — the most common real cause of
// that message here is the same stale blockhash, just caught one step
// earlier, at sign time instead of send time. Kept deliberately narrow
// otherwise: a genuine on-chain rejection must NOT be retried, or the buyer
// gets sent back to their wallet for a payment that will never succeed.
function isBlockhashExpiredError(err) {
  return /blockhash not found|block height exceeded|failed to simulate|simulation failed/i.test(
    err?.message || "",
  );
}

/**
 * Owns the buyer-paid Solana checkout: creating/reusing a payment intent,
 * the AML eligibility check, building+signing+broadcasting the transaction
 * (with blockhash-expiry retry), server-side verification, and recording
 * the resulting order. Extracted out of Cart.jsx so the highest-risk logic
 * in the app (real money moving on-chain) can be reasoned about — and
 * tested — independently of the checkout UI.
 *
 * Buyer-paid flow, three steps against ivanaservertenant:
 *   1. build-payment-transaction with feeMode: "buyer" — the backend
 *      computes order totals from the stored intent and builds every
 *      transfer leg (treasury/gov/platform-fee/suppliers) using THIS
 *      order's tenant's own configured wallets, then hands the
 *      transaction back UNSIGNED with the buyer as its feePayer.
 *   2. The buyer's wallet signs it, and this app broadcasts it directly
 *      to the cluster and waits for confirmation.
 *   3. verify-payment — the backend re-reads the confirmed transaction
 *      and checks the actual on-chain balance delta for every leg against
 *      the intent before recording settlement.
 *
 * Why the build step still exists rather than constructing the
 * transaction here: every tenant has their own treasury, gov, platform-fee
 * and supplier wallets and their own rate table. Building client-side
 * means shipping all of that in the bundle, which is exactly the bug this
 * flow used to have (hardcoded addresses that were correct for one tenant
 * and wrong for every other).
 *
 * @returns {{
 *   loading: boolean,
 *   error: string|null,
 *   eligibilityStatus: 'checking'|'approved'|'rejected'|null,
 *   txSignature: string|null,
 *   completedOrder: object|null,
 *   orderRecordFailed: boolean,
 *   recordingOrder: boolean,
 *   pay: (args: {
 *     products: import("../lib/orderTotals").CartProduct[],
 *     customer: object,
 *     detectedCountry: string|undefined,
 *     walletAddress: string|null,
 *     paymentMethod: 'USDC'|'HBX',
 *     validationError: string|null,
 *     onSuccess?: () => void,
 *   }) => Promise<void>,
 *   retrySaveOrder: () => void,
 *   reset: () => void,
 *   showError: (message: string) => void,
 * }}
 */
export default function usePaymentFlow() {
  const dispatch = useDispatch();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [eligibilityStatus, setEligibilityStatus] = useState(null);
  const [txSignature, setTxSignature] = useState(null);
  // Snapshot of the order details taken at the moment payment succeeds —
  // dispatch(resetCart()) clears the redux cart right after.
  const [completedOrder, setCompletedOrder] = useState(null);
  // Set when recordOrder rejects. Only surfaced on the success screen,
  // because by then the payment itself has already succeeded.
  const [orderRecordFailed, setOrderRecordFailed] = useState(false);
  // Returned by createPaymentIntent — every downstream call (AML check,
  // build-payment-transaction) is scoped by this instead of raw
  // customer/product data, per the multitenant backend's payment-intent
  // model.
  const [intentId, setIntentId] = useState(null);
  const [checkoutQuote, setCheckoutQuote] = useState(null);
  // True from just before recordOrder until it settles.
  const [recordingOrder, setRecordingOrder] = useState(false);
  // Minted once per checkout attempt (lazily, on the first
  // createPaymentIntent call), reused across every retry of that SAME
  // attempt, cleared alongside intentId in reset(). Guards against a
  // dropped response minting a second, independently-payable intent for
  // one order if the retry never saw intentId get set the first time — a
  // ref, not state, since it doesn't need to trigger a re-render.
  const idempotencyKeyRef = useRef(null);
  const checkoutTokenRef = useRef(null);
  const checkoutFingerprintRef = useRef(null);
  const submissionRef = useRef(false);

  const setPaymentError = (message) => {
    setError(message);
    showToast(message, "error");
  };

  // ─── Create the payment intent, then check AML eligibility ────────────────
  // The multitenant backend can no longer check eligibility on a bare
  // wallet address — check-aml-eligibility now takes ?intentId=...&wallet=...
  // and resolves the tenant from the intent. Returns the intentId on
  // success, or null (having already surfaced an error) on failure.
  const ensureIntentAndEligibility = async ({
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
        setIntentId(null);
        setCheckoutQuote(null);
        checkoutTokenRef.current = null;
        idempotencyKeyRef.current = null;
        checkoutFingerprintRef.current = null;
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
          idempotencyKey: idempotencyKeyRef.current,
        });
        currentIntentId = intent.intentId;
        if (!intent.checkoutToken)
          throw new Error(
            "Checkout access was not returned. Refresh the app before paying.",
          );
        checkoutTokenRef.current = intent.checkoutToken;
        checkoutFingerprintRef.current = currentFingerprint;
        setIntentId(currentIntentId);
        setCheckoutQuote(intent.breakdown || null);

        const catalogItems = intent.catalogItems;
        const currentById = new Map(
          products.map((item) => [String(item.id), item]),
        );
        if (catalogItems) {
          if (
            catalogItems.length !== products.length ||
            catalogItems.some(
              (item) =>
                !currentById.has(String(item.productId)) ||
                currentById.get(String(item.productId)).quantity !==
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
            setCheckoutQuote(null);
            return null;
          }
        }
        const pricesChanged =
          catalogItems?.some(
            (item) =>
              cents(currentById.get(String(item.productId))?.price) !==
              cents(item.unitPriceUsdc),
          ) ?? false;
        const totalChanged =
          Number.isFinite(intent.breakdown?.total) &&
          cents(intent.breakdown.total) !== cents(totalAmount(products));
        if (pricesChanged || totalChanged) {
          if (pricesChanged) {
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

      // Always re-run the eligibility check itself, even when reusing an
      // existing intent — the wallet may have changed since the last
      // attempt (e.g. rejected, then the buyer connected a different one).
      const res = await makePaymentsRequest.get(
        `/webthree/check-aml-eligibility?intentId=${currentIntentId}&wallet=${walletAddress}`,
      );
      const eligible = !!res.data?.eligible;
      setEligibilityStatus(eligible ? "approved" : "rejected");

      if (!eligible) {
        setPaymentError(
          "This wallet is not eligible to complete this transaction.",
        );
        return null;
      }

      return currentIntentId;
    } catch (err) {
      // Fail closed on the frontend too — an errored check should not read
      // as a green light to pay.
      console.error("Eligibility check error:", err);
      setEligibilityStatus("rejected");
      // wrhseapi's own create-payment-intent errors come back as
      // { message } (e.g. "no tenant payments key configured yet");
      // ivanaservertenant's upstream errors (proxied through unchanged)
      // use { error: { message } } — check both.
      setPaymentError(getPaymentErrorMessage(err));
      return null;
    }
  };

  const saveCompletedOrder = async (order) => {
    if (!order) return;
    setRecordingOrder(true);
    setOrderRecordFailed(false);
    try {
      const saved = await recordOrder({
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
      });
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
    } catch (err) {
      console.error("Could not record order:", {
        status: err.response?.status,
      });
      setOrderRecordFailed(true);
    } finally {
      setRecordingOrder(false);
    }
  };

  // Re-runs saveCompletedOrder against the last completedOrder snapshot —
  // exposed for the success screen's "Retry saving order" action.
  const retrySaveOrder = () => saveCompletedOrder(completedOrder);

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

    // Re-verifies (and, if needed, silently or actively reconnects) the
    // wallet right before it's actually needed — never on page load. For
    // Phantom/Solflare this just confirms the extension's active account
    // still matches walletAddress; for MWA (no silent reconnect mode at
    // all, see walletProviders.js) this is the moment the OS wallet picker
    // is allowed to appear, after a fresh app launch lost the in-memory
    // session.
    let provider;
    try {
      provider = await ensureConnected(walletId, walletAddress);
    } catch (err) {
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

    try {
      // Create only when paying, before requesting a payable intent.
      // This RPC broadcasts/confirms; amounts are verified server-side.
      const solanaRpc = getSolanaClusterConfig().rpc;
      const solanaConnection = new Connection(solanaRpc, {
        commitment: "confirmed",
        wsEndpoint: getSolanaWsEndpoint(solanaRpc),
      });
      const currentIntentId = await ensureIntentAndEligibility({
        products,
        customer,
        detectedCountry,
        walletAddress,
        paymentMethod,
        onQuoteChanged,
      });
      if (!currentIntentId) {
        return;
      }

      // Built ONCE. Only the blockhash is allowed to change between
      // attempts, so the instructions the backend authored — and therefore
      // every amount and destination — are identical on a retry to what they
      // were on the first pass.
      const buildRes = await makePaymentsRequest.post(
        "/webthree/build-payment-transaction",
        {
          intentId: currentIntentId,
          walletAddress,
          paymentMethod,
          feeMode: "buyer",
        },
      );
      const { orderId, transaction: serializedTransaction } = buildRes.data;
      const currentOrderId = orderId;

      let signature;
      for (let attempt = 0; ; attempt++) {
        // Rehydrated from the original bytes each pass rather than mutating
        // the previous attempt's object, so a stale signature from a failed
        // attempt can't ride along on the next one.
        const transaction = Transaction.from(
          Buffer.from(serializedTransaction, "base64"),
        );

        // Always refreshed — see MAX_BLOCKHASH_RETRIES's comment above for
        // why this now runs on attempt 0 too, not only on a retry.
        const { blockhash } =
          await solanaConnection.getLatestBlockhash("confirmed");
        transaction.recentBlockhash = blockhash;

        let signedTransaction;
        try {
          signedTransaction = await provider.signTransaction(transaction);
        } catch (signErr) {
          if (signErr.code === 4001) {
            setPaymentError("Transaction cancelled.");
            return;
          }
          // A wallet simulates before showing its approval screen, so a
          // blockhash that was already stale on arrival fails HERE, not at
          // sendRawTransaction below — same underlying cause as that retry,
          // just caught a step earlier. Retry with a freshly-fetched
          // blockhash instead of giving up on something a fresh hash would
          // likely have fixed.
          if (
            isBlockhashExpiredError(signErr) &&
            attempt < MAX_BLOCKHASH_RETRIES
          ) {
            showToast("That approval took a little long. Retrying…", "info");
            continue;
          }
          setPaymentError("Could not sign the transaction. Please try again.");
          return;
        }

        try {
          signature = await solanaConnection.sendRawTransaction(
            signedTransaction.serialize(),
            {
              skipPreflight: false,
              maxRetries: 3,
            },
          );
          await solanaConnection.confirmTransaction(signature, "confirmed");
          break;
        } catch (sendErr) {
          if (
            isBlockhashExpiredError(sendErr) &&
            attempt < MAX_BLOCKHASH_RETRIES
          ) {
            // Not silent — the buyer is about to see their wallet's
            // approval screen again for the same purchase, which would
            // otherwise look like a bug rather than an automatic retry.
            showToast("That approval took a little long. Retrying…", "info");
            continue;
          }
          throw sendErr;
        }
      }

      // Settled server-side. The money has already moved on-chain by this
      // point, so a failure here means "confirmed but not recorded", not
      // "not paid" — hence the contact-us wording rather than a retry
      // prompt. The backend's reconcile job independently sweeps intents
      // that were paid but never verified, so this is recoverable without
      // the buyer doing anything.
      const verifyRes = await makePaymentsRequest.post(
        "/webthree/verify-payment",
        {
          intentId: currentIntentId,
          signature,
          walletAddress,
          paymentMethod,
        },
      );

      if (verifyRes.data?.success) {
        setTxSignature(signature);
        requestWalletBalanceRefresh();

        const items = products.map((p) => ({
          productId: p.id,
          title: p.title,
          eventStage: p.eventStage || null,
          quantity: p.quantity,
          unitPriceUsdc: p.price,
        }));

        // Snapshot for the receipt PDF — taken now because
        // dispatch(resetCart()) below wipes the redux cart.
        const orderSnapshot = {
          checkoutToken: checkoutTokenRef.current,
          orderId: currentOrderId,
          date: new Date(),
          paymentMethod,
          txSignature: signature,
          walletAddress,
          customer: { ...customer, country: detectedCountry },
          items,
          totals: {
            subtotal: checkoutQuote?.netAmount ?? netAmount(products),
            vat: checkoutQuote?.vatAmount ?? vatAmount(products),
            fee: checkoutQuote?.transactionFee ?? transactionFee(products),
            total: checkoutQuote?.total ?? totalAmount(products),
          },
        };
        setCompletedOrder(orderSnapshot);
        saveCompletedOrder(orderSnapshot);

        dispatch(resetCart());
        onSuccess?.();
      } else {
        setPaymentError(
          verifyRes.data?.message ||
            `Payment sent but confirmation failed. Please contact main@habixgroup.top.`,
        );
      }
    } catch (err) {
      console.error("Payment error:", err);
      if (err.response) {
        console.error(
          "Payment error response:",
          err.response.status,
          err.response.data,
        );
      }

      if (
        paymentMethod === "HBX" &&
        err.response?.config?.url?.includes("build-payment-transaction")
      ) {
        setPaymentError(getPaymentErrorMessage(err));
        return;
      }

      const code = err.response?.data?.error?.details?.code;
      const serverMessage =
        err.response?.data?.error?.message ||
        err.response?.data?.message ||
        null;

      if (code === "INSUFFICIENT_SOL") {
        // Distinct from "not enough USDC" — the buyer has the money for the
        // order itself and only lacks the fraction of a cent of SOL the
        // network charges to move it, so the message has to say that
        // clearly or it reads as a contradiction.
        //
        // Prefer the server's wording: it names the wallet's actual SOL
        // balance, which this hardcoded copy can't. Kept as the fallback
        // for the case where the code arrives without a message.
        setPaymentError(
          serverMessage ||
            "Your wallet needs a small amount of SOL (about $0.01 worth) to cover the Solana network fee. Add some and try again.",
        );
      } else if (isBlockhashExpiredError(err)) {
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
