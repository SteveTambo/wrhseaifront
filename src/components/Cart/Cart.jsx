import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import useBackButton from "../../hooks/useBackButton";
import "./Cart.scss";
import { formatUsdc } from "../../lib/money";
import { cloudinaryUrl } from "../../lib/cloudinaryImage";
import DeleteOutlinedIcon from "@mui/icons-material/DeleteOutlined";
import CloseIcon from "@mui/icons-material/Close";
import AddIcon from "@mui/icons-material/Add";
import RemoveIcon from "@mui/icons-material/Remove";
import ShoppingCartOutlinedIcon from "@mui/icons-material/ShoppingCartOutlined";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import { useSelector, useDispatch } from "react-redux";
import { removeItem, resetCart, updateQuantity } from "../../redux/cartReducer";
import { makePaymentsRequest } from "../../makePaymentsRequest";
import { createPaymentIntent } from "../../createPaymentIntent";
import { getPaymentErrorMessage } from "../../lib/paymentError";
import { recordOrder } from "../../api/storeApi";

import {
  Dialog,
  DialogContent,
  DialogActions,
  TextField,
  Button,
  CircularProgress,
  Alert,
  Box,
  Typography,
  Link,
  FormControl,
  FormControlLabel,
  Checkbox,
  InputLabel,
  Select,
  MenuItem,
  Autocomplete,
} from "@mui/material";
import { Connection, Transaction } from "@solana/web3.js";
import { showToast } from "../../lib/toastStore";

import {
  getActiveProvider,
  getStoredWalletId,
  clearStoredWallet,
  ensureConnected,
  isMobileBrowser,
} from "../../walletProviders";
import { savePdf } from "../../lib/savePdf";
import { detectCountry } from "../../lib/detectCountry";
import { EVENT_STAGE_LABELS } from "../../lib/eventStage";
import {
  SUPPORTED_COUNTRIES,
  getCountryName,
  getStatesOfCountry,
  getCitiesOfState,
  loadDeliveryLocations,
} from "../../lib/deliveryLocations";

// ─── CONFIG ───────────────────────────────────────────────────────────────────
// VAT_RATE and TRANSACTION_FEE_RATE are the only two rates that are genuinely
// GLOBAL on ivanaservertenant (GOVERNMENT_WALLET_ADDRESS/
// PLATFORM_TRANSACTION_FEE_RATE env vars there, not tenant-configurable), so
// mirroring them here for the pre-checkout summary is safe. Everything else
// this component used to hardcode — treasury/gov wallet addresses, mint
// addresses, HBX/USDT conversion rates, the supplier payout rate — is
// per-tenant on ivanaservertenant (each merchant sets their own in the
// dashboard's "Wallets & mints" tab) and is now resolved SERVER-SIDE by
// build-payment-transaction below, using the tenant the payment intent
// belongs to. Hardcoding any of that here would silently send every
// merchant's payment to whichever one address happened to be in this app's
// .env — see the git history for why this file no longer builds the Solana
// transaction itself.
const VAT_RATE = 0.16; // 16% VAT, remitted to the (global) government wallet
const TRANSACTION_FEE_RATE = 0.016; // 1.6% of the pre-VAT subtotal
// Client-side ESTIMATE only, for display before checkout — the actual split
// used on-chain is computed by build-payment-transaction from the tenant's
// own configured rate, and may differ from this if a merchant has set a
// non-default rate.
const SUPPLIER_PAYOUT_RATE = 0.7;
// ─────────────────────────────────────────────────────────────────────────────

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
const MAX_BLOCKHASH_RETRIES = 2;

// Where a scanned ticket QR should point.
//
// This used to be window.location.origin, which is wrong everywhere the
// ticket actually matters: in dev it bakes http://localhost:5173 into the
// PDF, and inside the Android WebView the origin is https://localhost —
// neither resolves to anything on the phone at the door, and the PDF
// outlives the session that produced it. It has to be the public site,
// which the running page has no way to know, so it is configured.
//
// Falls back to the current origin only so a preview build with no env set
// still produces a QR rather than "undefined/verify/...".
const PUBLIC_SITE_URL = (
  import.meta.env.VITE_PUBLIC_SITE_URL || window.location.origin
).replace(/\/+$/, "");

// The store's logo, as something jsPDF's addImage will take.
//
// Goes through a canvas rather than handing the URL straight to jsPDF
// for two reasons: jsPDF needs the raw bytes and won't fetch for us, and
// Cloudinary's f_auto can serve webp/avif, which it can't decode. Drawing
// to a canvas and re-exporting PNG sidesteps both.
//
// Deliberately best-effort and never rethrows: a CORS refusal, a broken
// URL or a store that simply never set a logo all end the same way, with
// the plain unbranded ticket that every ticket looked like before this.
// A missing logo must not cost the buyer their admission PDF.
async function loadLogoDataUrl(url) {
  if (!url) return null;
  try {
    // Capped small — a ticket header is ~14mm tall, and pulling a 3000px
    // original into a PDF the buyer downloads on mobile data is waste.
    const src = cloudinaryUrl(url, 240);
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      // Required for the canvas below to stay untainted; Cloudinary
      // serves delivery URLs with a permissive CORS header.
      el.crossOrigin = "anonymous";
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("logo failed to load"));
      el.src = src;
    });
    const canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    canvas.getContext("2d").drawImage(img, 0, 0);
    return {
      dataUrl: canvas.toDataURL("image/png"),
      ratio: img.naturalWidth / img.naturalHeight,
    };
  } catch {
    return null;
  }
}

// The buyer's own RPC endpoint, used to broadcast and confirm. Note this is
// the buyer's connection, not the backend's — the amounts and destinations
// were fixed server-side at build time and are re-verified server-side
// against the on-chain result, so nothing here is trusted with anything but
// getting the bytes to the cluster.
const solanaConnection = new Connection(
  import.meta.env.VITE_SOLANA_RPC,
  "confirmed",
);

// web3.js surfaces an expired blockhash as a plain send error rather than a
// typed one, so this matches on the message. Kept deliberately narrow: a
// genuine on-chain rejection must NOT be retried, or the buyer gets sent
// back to their wallet for a payment that will never succeed.
function isBlockhashExpiredError(err) {
  return /blockhash not found|block height exceeded/i.test(err?.message || "");
}

// Two-leg checkout: pick a payment method against the order summary first,
// then collect delivery details right before the actual pay action — each
// screen only shows what's relevant to that decision, instead of one long
// dialog with everything stacked at once.
const STEP = { METHOD: "METHOD", DETAILS: "DETAILS", SUCCESS: "SUCCESS" };

const Cart = ({ onClose }) => {
  const products = useSelector((state) => state.cart.products);
  const dispatch = useDispatch();

  const walletAddress = localStorage.getItem("walletAddress");

  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(STEP.METHOD);
  const [paymentMethod, setPaymentMethod] = useState("USDC"); // "HBX" | "USDC" | "USDT"
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [eligibilityStatus, setEligibilityStatus] = useState(null);
  const [txSignature, setTxSignature] = useState(null);
  // Snapshot of everything the receipt PDF needs, taken at the moment
  // payment succeeds — dispatch(resetCart()) clears `products` right
  // after, so the SUCCESS screen's "Download receipt" button can't read
  // any of this from live state by the time it's clicked.
  const [completedOrder, setCompletedOrder] = useState(null);
  // Set when recordOrder rejects. Only surfaced on the success screen,
  // because by then the payment itself has already succeeded.
  const [orderRecordFailed, setOrderRecordFailed] = useState(false);
  // Returned by createPaymentIntent — every downstream call (AML check,
  // build-payment-transaction) is scoped by this instead of raw
  // customer/product data, per the multitenant backend's payment-intent
  // model.
  const [intentId, setIntentId] = useState(null);
  // Minted once per checkout attempt (lazily, on the first
  // createPaymentIntent call), reused across every retry of that SAME
  // attempt, cleared alongside intentId in handleClose. Guards against a
  // dropped response minting a second, independently-payable intent for
  // one order if the retry never saw intentId get set the first time — a
  // ref, not state, since it doesn't need to trigger a re-render.
  const idempotencyKeyRef = useRef(null);

  const [customer, setCustomer] = useState({
    name: "",
    email: "",
    phone: "",
    province: "",
    city: "",
    address: "", // street, complex, unit — free text
  });

  // True from just before recordOrder until it settles. Gates every way out
  // of the success screen, so the buyer can't dismiss it in the window
  // before their tickets exist. Set alongside STEP.SUCCESS rather than in
  // recordOrder's .then, so there is no frame where the screen is up and
  // this is still false.
  const [recordingOrder, setRecordingOrder] = useState(false);

  // Same reasoning as recordingOrder, for the window AFTER the tickets
  // exist: the codes are never handed to the client again once this
  // dialog closes (see order.controller.js's own comment on the same
  // point), so every way out of the success screen stays blocked until
  // handleDownloadTickets has actually run once. Once it has, closing
  // without having kept the file is the buyer's own risk from there --
  // this only guards the one chance they get, not every subsequent one.
  const [ticketsDownloaded, setTicketsDownloaded] = useState(false);

  // The same one-chance problem, for an order with no tickets: the
  // collection code is on the receipt and nowhere else the buyer can
  // reach, and it is now the only way a stall can mark their order handed
  // over. Closing without it means turning up with nothing to show.
  const [receiptDownloaded, setReceiptDownloaded] = useState(false);

  // Deliberately NOT part of `customer`: it's an acknowledgement made for
  // one checkout, not a detail about the buyer, and it must never be
  // carried over or pre-ticked on a later order. handleClose resets it
  // with the rest of the per-attempt state.
  const [consentAccepted, setConsentAccepted] = useState(false);

  // Country is never a field the buyer fills in or overrides — it's
  // detected (detectCountry.js — IP-based, cached, Kenya fallback) and
  // gates the whole delivery step. `undefined` = not checked yet (never
  // shown as either eligible or blocked while this is unresolved, to
  // avoid a flash of the wrong state); once resolved it's the ISO2 code
  // regardless of whether it's actually one of SUPPORTED_COUNTRIES — see
  // countryEligible below for that check.
  const [detectedCountry, setDetectedCountry] = useState(undefined);

  useEffect(() => {
    if (step !== STEP.DETAILS || detectedCountry !== undefined) return;
    let cancelled = false;
    detectCountry().then((code) => {
      if (!cancelled) setDetectedCountry(code.toUpperCase());
    });
    return () => {
      cancelled = true;
    };
  }, [step, detectedCountry]);

  // null = still checking. WRHSE only ships to SUPPORTED_COUNTRIES — a
  // buyer detected outside that set gets no dropdowns and no working Pay
  // button at all (see the DETAILS step JSX and handlePayment's guard
  // below), not a country picker that would let them place an order
  // that can't actually be fulfilled.
  const countryEligible =
    detectedCountry === undefined
      ? null
      : SUPPORTED_COUNTRIES.includes(detectedCountry);

  // Cascading dropdowns: both derived, not stored — changing province
  // just recomputes cities, no separate "reset the list" effect needed.
  // Every SUPPORTED_COUNTRIES entry has real state/city data (this is a
  // small, hand-curated set, not the full country-state-city dataset), so
  // there's no "no data for this one" case to handle here — that's what
  // countryEligible above is for.
  // The states/cities dataset is ~900KB across 21 markets, so it is NOT in
  // the main bundle — it arrives as its own chunk the first time a buyer
  // opens the dialog. Fetched on `open` rather than on reaching the delivery
  // step so it is already in hand by the time the fields render; most
  // sessions never open the cart at all and pay nothing for it.
  const [locationData, setLocationData] = useState(null);
  const [locationsFailed, setLocationsFailed] = useState(false);

  useEffect(() => {
    if (!open || locationData) return undefined;
    let alive = true;
    setLocationsFailed(false);
    loadDeliveryLocations()
      .then((data) => {
        if (alive) setLocationData(data);
      })
      .catch((err) => {
        console.error("Could not load delivery locations:", err);
        // Surfaced rather than swallowed: without this chunk the province
        // and city selects are empty, and validateForm requires both — so
        // the buyer would otherwise face a Pay button that can never
        // unlock, with nothing on screen explaining why.
        if (alive) setLocationsFailed(true);
      });
    return () => {
      alive = false;
    };
  }, [open, locationData]);

  const provinces = useMemo(
    () =>
      countryEligible && locationData
        ? getStatesOfCountry(locationData, detectedCountry)
        : [],
    [countryEligible, detectedCountry, locationData],
  );

  const cities = useMemo(
    () =>
      countryEligible && locationData && customer.province
        ? getCitiesOfState(locationData, detectedCountry, customer.province)
        : [],
    [countryEligible, detectedCountry, customer.province, locationData],
  );

  // ─── Helper to set error in both Alert and toast ──────────────────────────
  const setPaymentError = (message) => {
    setError(message);
    showToast(message, "error");
  };

  // ─── Create the payment intent, then check AML eligibility ────────────────
  // The multitenant backend can no longer check eligibility on a bare
  // wallet address — check-aml-eligibility now takes ?intentId=...&wallet=...
  // and resolves the tenant from the intent. And creating an intent needs
  // the full customer object (name/email/phone/location are all required by
  // createPaymentIntent), which isn't available the instant the dialog
  // opens the way a bare wallet address was. So this used to run
  // automatically on dialog-open; now it runs as a preflight step right
  // before payment, once the form is filled in — see handlePayment below.
  // Returns the intentId on success, or null (having already surfaced an
  // error) on failure.
  const ensureIntentAndEligibility = async () => {
    setEligibilityStatus("checking");
    try {
      let currentIntentId = intentId; // reuse an existing intent on retry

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
          idempotencyKey: idempotencyKeyRef.current,
        });
        currentIntentId = intent.intentId;
        setIntentId(currentIntentId);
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

  // ─── Helpers (all USDC-denominated — the base currency) ───────────────────
  // Net subtotal — amount owed to the company (treasury), pre-VAT.
  const netAmount = () => {
    let total = 0;
    products.forEach((item) => (total += item.quantity * item.price));
    return total;
  };

  // VAT — 16% of the net subtotal, remitted to the government wallet.
  const vatAmount = () => netAmount() * VAT_RATE;

  // Transaction fee — 1.6% of the net subtotal, part of what the customer
  // pays. Settles to the treasury wallet alongside the company commission.
  const transactionFee = () => netAmount() * TRANSACTION_FEE_RATE;

  // Total the customer's wallet actually pays out (net + VAT + fee), in USDC.
  const totalAmount = () => netAmount() + vatAmount() + transactionFee();

  // ─── Consignment / supplier settlement helpers ────────────────────────────
  // Expects each product in the cart to carry `isConsignment` (bool) and
  // `supplierWallet` (string) fields — populate these from the product API
  // response when the item is added to the cart.
  const consignmentItems = () =>
    products.filter((p) => p.isConsignment && p.supplierWallet);

  const isConsignmentOrder = () => consignmentItems().length > 0;

  // Groups consignment items by supplier wallet, summing each supplier's own
  // net amount (qty × price, in USDC). Display-only estimate — see
  // SUPPLIER_PAYOUT_RATE above.
  const supplierBreakdown = () => {
    const map = new Map(); // supplierWallet -> netAmount
    consignmentItems().forEach((p) => {
      const itemNet = p.quantity * p.price;
      map.set(p.supplierWallet, (map.get(p.supplierWallet) || 0) + itemNet);
    });
    return map;
  };

  // Estimated total settlement across all suppliers in the cart, in USDC —
  // display only; build-payment-transaction computes the authoritative
  // split server-side from the tenant's own configured rate.
  const totalSupplierAmount = () => {
    let total = 0;
    supplierBreakdown().forEach((net) => {
      total += net * SUPPLIER_PAYOUT_RATE;
    });
    return total;
  };

  const validateForm = () => {
    if (!countryEligible)
      return "WRHSE does not currently deliver to your location.";
    if (!customer.name.trim()) return "Full name is required.";
    if (!customer.email.trim()) return "Email is required.";
    if (!customer.phone.trim()) return "Phone number is required.";
    if (!customer.province.trim()) return "Province/State is required.";
    if (!customer.city.trim()) return "City is required.";
    if (!customer.address.trim()) return "Street address is required.";
    if (!consentAccepted)
      return "Please confirm you understand the payment is final before continuing.";
    return null;
  };

  const handleClose = useCallback(() => {
    if (loading) return;
    // Guarded here rather than only on the buttons, because Escape, a
    // backdrop click and Android's back gesture all land on this same
    // function — hiding the × alone would leave three other ways to dismiss
    // the screen before the tickets exist.
    if (recordingOrder) return;
    // Same reasoning, for the window after: an order with tickets stays
    // undismissable — by any of the same four routes — until the buyer
    // has actually triggered the download at least once.
    if (completedOrder?.tickets?.length > 0 && !ticketsDownloaded) return;
    // And for an order with no tickets, the receipt carries the
    // collection code — the only thing that gets it handed over at the
    // stall. Only gated once a code actually exists: an order recorded
    // before collection codes, or one whose recordOrder call failed, has
    // nothing to download that the buyer needs, and trapping them on a
    // screen they can't satisfy would be worse than letting them out.
    if (
      !completedOrder?.tickets?.length &&
      completedOrder?.collectionCode &&
      !receiptDownloaded
    )
      return;
    setOpen(false);
    setTimeout(() => {
      setStep(STEP.METHOD);
      setError(null);
      setTxSignature(null);
      setEligibilityStatus(null);
      setIntentId(null);
      setCompletedOrder(null);
      setOrderRecordFailed(false);
      setConsentAccepted(false);
      setRecordingOrder(false);
      setTicketsDownloaded(false);
      setReceiptDownloaded(false);
      idempotencyKeyRef.current = null;
    }, 300);
  }, [
    loading,
    recordingOrder,
    completedOrder,
    ticketsDownloaded,
    receiptDownloaded,
  ]);

  // Android's back gesture closes the checkout dialog, matching what
  // Escape already does on desktop. handleClose's own `loading` guard is
  // what keeps back from abandoning a payment that is mid-flight -- during
  // a signature or a broadcast it consumes the press and does nothing,
  // which is the correct behaviour here.
  useBackButton(open, handleClose);

  const handleNext = () => {
    if (!walletAddress) {
      setPaymentError("Please connect your wallet first.");
      return;
    }
    setError(null);
    setStep(STEP.DETAILS);
  };

  // ─── Buyer-paid payment ────────────────────────────────────────────────────
  // Three steps against ivanaservertenant:
  //
  //   1. build-payment-transaction with feeMode: "buyer" — the backend
  //      computes order totals from the stored intent and builds every
  //      transfer leg (treasury/gov/platform-fee/suppliers) using THIS
  //      order's tenant's own configured wallets, then hands the
  //      transaction back UNSIGNED with the buyer as its feePayer.
  //   2. The buyer's wallet signs it, and this app broadcasts it directly
  //      to the cluster and waits for confirmation.
  //   3. verify-payment — the backend re-reads the confirmed transaction
  //      and checks the actual on-chain balance delta for every leg against
  //      the intent before recording settlement.
  //
  // Why the build step still exists rather than constructing the
  // transaction here: every tenant has their own treasury, gov, platform-fee
  // and supplier wallets and their own rate table. Building client-side
  // means shipping all of that in the bundle, which is exactly the bug this
  // flow used to have (hardcoded addresses that were correct for one tenant
  // and wrong for every other). Who pays the network fee and who builds the
  // instructions are separate questions — the backend keeps the second one.
  //
  // Compared to the sponsored flow this replaced: no platform SOL is spent
  // per order, there's no fee payer wallet that can run dry and take
  // checkout down for every tenant at once, the submit round trip is gone
  // entirely, and verification is strictly stronger (real on-chain deltas
  // rather than the expected values the fee payer had signed for). The buyer
  // needs a small amount of SOL for the network fee; the build step checks
  // that up front and returns INSUFFICIENT_SOL if they don't have it.
  const handlePayment = async () => {
    setError(null);

    if (!walletAddress) {
      setPaymentError("Please connect your wallet first.");
      return;
    }
    const formError = validateForm();
    if (formError) {
      setPaymentError(formError);
      return;
    }

    const walletId = getStoredWalletId();
    if (!walletId) {
      setPaymentError("Please connect your wallet first.");
      return;
    }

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
      return;
    }

    try {
      const currentIntentId = await ensureIntentAndEligibility();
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

        if (attempt > 0) {
          const { blockhash } =
            await solanaConnection.getLatestBlockhash("confirmed");
          transaction.recentBlockhash = blockhash;
        }

        let signedTransaction;
        try {
          signedTransaction = await provider.signTransaction(transaction);
        } catch (signErr) {
          if (signErr.code === 4001) {
            setPaymentError("Transaction cancelled.");
          } else {
            setPaymentError(
              "Could not sign the transaction. Please try again.",
            );
          }
          return;
        }

        try {
          signature = await solanaConnection.sendRawTransaction(
            signedTransaction.serialize(),
            { skipPreflight: false, maxRetries: 3 },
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
            showToast("That approval took a little long — retrying…", "info");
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
        setRecordingOrder(true);
        setStep(STEP.SUCCESS);

        const items = products.map((p) => ({
          productId: p.id,
          title: p.title,
          eventStage: p.eventStage || null,
          quantity: p.quantity,
          unitPriceUsdc: p.price,
        }));

        // Snapshot for the receipt PDF — taken now because
        // dispatch(resetCart()) below wipes `products`.
        setCompletedOrder({
          orderId: currentOrderId,
          date: new Date(),
          paymentMethod,
          // `signature` — the one this client broadcast and just had
          // verified above. This used to read submitRes.data.signature, a
          // variable that does not exist in this flow (a leftover from the
          // sponsored submit-payment-transaction path), so it threw a
          // ReferenceError here on EVERY successful payment.
          //
          // It threw after setStep(STEP.SUCCESS), which is what made it so
          // hard to see: the buyer got the success screen and a working Tx
          // link, while everything below this line silently never ran —
          // setCompletedOrder (so no receipt and no ticket download),
          // recordOrder (so no order for the merchant and no tickets
          // minted) and the cart reset (so the cart still showed the items
          // that had just been paid for).
          txSignature: signature,
          customer: { ...customer, country: detectedCountry },
          items,
          totals: {
            subtotal: netAmount(),
            vat: vatAmount(),
            fee: transactionFee(),
            total: totalAmount(),
          },
        });

        // Best-effort — wrhseapi's own record of this order, for the
        // merchant's Orders tab. Never blocks or reverts the success
        // screen: the payment already went through on-chain by this
        // point, so a failure here would only mean this order doesn't
        // show up in Store Setup, not that anything needs undoing.
        recordOrder({
          productIds: products.map((p) => p.id),
          items,
          customer: { ...customer, country: detectedCountry },
          totalAmount: totalAmount(),
          paymentMethod,
          walletAddress,
          externalOrderId: currentOrderId,
          txSignature: signature,
        })
          .then((saved) => {
            // Admission tickets are minted server-side for any event
            // listing in this order (see wrhseapi's order.controller) and
            // come back on this response only. Fold them into the snapshot
            // so the success screen can offer the PDF.
            // Same one-shot deal for the collection code and the store's
            // branding: this response is the only place either of them
            // reaches the buyer's browser. The code is what the merchant
            // scans to hand the order over, so a receipt built without it
            // is a receipt the buyer can't collect on.
            setCompletedOrder((prev) =>
              prev
                ? {
                    ...prev,
                    tickets: saved?.tickets?.length
                      ? saved.tickets
                      : prev.tickets,
                    collectionCode: saved?.collectionCode || null,
                    store: saved?.store || null,
                  }
                : prev,
            );
          })
          .catch((err) => {
            console.error("Could not record order:", err);
            // For ordinary goods this is cosmetic — the payment already
            // settled on-chain and the merchant can reconcile from the
            // signature. For an event it is not: the tickets are minted by
            // that same call, so if it failed there is nothing to admit
            // the buyer with and they need to know now, while they still
            // have the screen in front of them.
            setOrderRecordFailed(true);
          })
          .finally(() => setRecordingOrder(false));

        dispatch(resetCart());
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
    }
  };

  // Builds a plain, one-page PDF receipt from the completedOrder snapshot
  // taken the moment payment succeeded (see handlePayment). Saving it is
  // downloadPdf's job, below. Pure client-side — no server round trip, no
  // stored copy; if the buyer needs another one, wrhseapi's own Order row
  // (see recordOrder above) is the durable record.
  const buildReceiptPdf = async (order) => {
    const {
      orderId,
      date,
      paymentMethod: method,
      txSignature: sig,
      customer: buyer,
      items,
      totals,
      collectionCode,
    } = order;

    // Dynamically imported (not a top-level import) so jsPDF and its
    // html2canvas/DOMPurify dependencies only ever load for a buyer who
    // actually clicks this button, instead of bloating the main bundle
    // Navbar/Cart already ship on every page.
    //
    // qrcode only loads when there's actually a code to draw — an order
    // recorded before collection codes existed, or one whose recordOrder
    // call failed, still gets its receipt.
    const [{ default: jsPDF }, QRCode] = await Promise.all([
      import("jspdf"),
      collectionCode ? import("qrcode") : Promise.resolve(null),
    ]);
    const doc = new jsPDF();
    const left = 20;
    const right = 190;
    let y = 20;

    // This receipt was written assuming one page, which held right up
    // until it started carrying the collection QR: a long enough item
    // list pushed the QR — the one thing on here that the buyer needs to
    // actually receive their order — clean off the bottom of the page,
    // silently. Anything that needs vertical room asks for it first.
    const PAGE_BOTTOM = doc.internal.pageSize.getHeight() - 20;
    const ensureRoom = (mm) => {
      if (y + mm <= PAGE_BOTTOM) return;
      doc.addPage();
      y = 20;
    };

    doc.setFontSize(18);
    doc.text("WRHSE Receipt", left, y);
    y += 10;

    doc.setFontSize(10);
    doc.text(`Order: ${orderId}`, left, y);
    y += 6;
    doc.text(`Date: ${date.toLocaleString()}`, left, y);
    y += 6;
    doc.text(`Paid with: ${method}`, left, y);
    y += 10;

    doc.setFontSize(12);
    doc.text("Billed to", left, y);
    y += 6;
    doc.setFontSize(10);
    if (buyer.name) {
      doc.text(buyer.name, left, y);
      y += 5;
    }
    if (buyer.email) {
      doc.text(buyer.email, left, y);
      y += 5;
    }
    const addressLine = [
      buyer.address,
      buyer.city,
      buyer.province,
      buyer.country,
    ]
      .filter(Boolean)
      .join(", ");
    if (addressLine) {
      doc.text(addressLine, left, y);
      y += 5;
    }
    y += 5;

    doc.setFontSize(12);
    doc.text("Items", left, y);
    y += 6;
    doc.setFontSize(10);
    items.forEach((item) => {
      ensureRoom(6);
      doc.text(`${item.quantity}x ${item.title}`, left, y);
      doc.text(
        `$${(item.quantity * item.unitPriceUsdc).toFixed(2)}`,
        right,
        y,
        { align: "right" },
      );
      y += 6;
    });

    // The totals block and the divider above it belong together — a page
    // break between them reads as a receipt with no total.
    ensureRoom(34);
    y += 2;
    doc.line(left, y, right, y);
    y += 8;

    const row = (label, value, big) => {
      doc.setFontSize(big ? 12 : 10);
      doc.text(label, left, y);
      doc.text(value, right, y, { align: "right" });
      y += big ? 8 : 6;
    };
    row("Subtotal", `$${totals.subtotal.toFixed(2)}`);
    row("VAT (16%)", `$${totals.vat.toFixed(2)}`);
    row("Transaction fee (1.6%)", `$${totals.fee.toFixed(2)}`);
    row("Total", `$${totals.total.toFixed(2)} USDC`, true);

    if (sig) {
      ensureRoom(16);
      y += 6;
      doc.setFontSize(9);
      doc.text(`Transaction signature: ${sig}`, left, y);
      y += 5;
      doc.text(`https://solscan.io/tx/${sig}`, left, y);
    }

    // The collection QR. This is now the only way an order the buyer
    // picks up in person gets marked delivered — the merchant scans it
    // at the stall — which protects the buyer as much as the seller:
    // nothing can be recorded as handed over unless the buyer was
    // standing there with this.
    //
    // Same URL-not-bare-code reasoning as the ticket QR: a phone's stock
    // camera resolves /collect/<code> to something actionable instead of
    // showing 22 characters of base64 and leaving the stall to type them.
    if (collectionCode && QRCode) {
      const qr = await QRCode.toDataURL(
        `${PUBLIC_SITE_URL}/collect/${collectionCode}`,
        {
          margin: 1,
          width: 512,
          errorCorrectionLevel: "M",
        },
      );

      // The whole block, heading through QR, kept on one page — a QR
      // split across a page break scans as nothing.
      ensureRoom(66);
      y += 14;
      doc.setFontSize(12);
      doc.setTextColor(0, 0, 0);
      doc.text("Collecting in person", left, y);
      y += 6;
      doc.setFontSize(9);
      doc.setTextColor(90, 90, 90);
      doc.text("Show this to the seller when you pick your order up.", left, y);
      y += 4;

      const qrSize = 42;
      doc.addImage(qr, "PNG", left, y, qrSize, qrSize);

      // Printed beside the QR for the same reason it's printed under the
      // ticket QR: a cracked screen or a scanner that won't focus
      // shouldn't stop someone collecting what they paid for.
      doc.setFontSize(8);
      doc.text("Collection code", left + qrSize + 8, y + 16);
      doc.setTextColor(0, 0, 0);
      doc.setFontSize(9);
      doc.text(
        doc.splitTextToSize(collectionCode, right - left - qrSize - 8),
        left + qrSize + 8,
        y + 22,
      );
    }

    return { doc, filename: `wrhse-receipt-${orderId}.pdf` };
  };

  // Builds one A6-ish page per admission ticket, each carrying its own QR.
  //
  // One page per ticket rather than one sheet listing all of them: each
  // code is redeemed separately at the door, so a group arriving apart
  // needs to be able to send each other a single page. jsPDF is imported
  // lazily here for the same reason as the receipt — neither library
  // should be in the bundle for buyers who never check out.
  const buildTicketsPdf = async (order) => {
    const {
      orderId,
      date,
      customer: buyer,
      items = [],
      tickets,
      store,
    } = order;
    // The logo is fetched alongside the libraries rather than after them
    // — it's a network round trip either way, and a buyer standing on a
    // success screen shouldn't wait for them in sequence. Resolves to
    // null on any failure (see loadLogoDataUrl) and the ticket falls back
    // to the plain wordmark header.
    const [{ default: jsPDF }, QRCode, logo] = await Promise.all([
      import("jspdf"),
      import("qrcode"),
      loadLogoDataUrl(store?.logoUrl),
    ]);

    const doc = new jsPDF({ unit: "mm", format: "a6" });
    const W = doc.internal.pageSize.getWidth();

    for (let i = 0; i < tickets.length; i += 1) {
      const t = tickets[i];
      if (i > 0) doc.addPage();
      const matchingItem = items.find((item) => item.title === t.productTitle);
      const ticketType =
        EVENT_STAGE_LABELS[t.eventStage] ||
        EVENT_STAGE_LABELS[matchingItem?.eventStage] ||
        null;

      // The QR carries a verify URL rather than the bare code, so a
      // phone's stock camera resolves it to something actionable instead
      // of showing 22 characters of base64 and leaving the door to type
      // them. The merchant's scanner reads the code back out of the path.
      const verifyUrl = `${PUBLIC_SITE_URL}/verify/${t.code}`;
      const qr = await QRCode.toDataURL(verifyUrl, {
        margin: 1,
        width: 512,
        errorCorrectionLevel: "M",
      });

      doc.setFillColor(0, 0, 0);
      doc.rect(0, 0, W, 18, "F");
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(16);
      doc.text("WRHSE", 10, 12);
      doc.setFontSize(8);
      doc.text("ADMIT ONE", W - 10, 12, { align: "right" });

      doc.setTextColor(0, 0, 0);

      // The seller's own mark, under the WRHSE band. A ticket is the one
      // thing from this whole flow the buyer keeps and shows to someone
      // else, so it's worth it carrying whose event it actually is —
      // WRHSE is the platform, not the promoter.
      //
      // Height-constrained, width derived from the real aspect ratio: a
      // wordmark logo and a square one are both common, and forcing
      // either into a fixed box would squash it.
      let headerBottom = 24;
      if (logo) {
        const logoH = 10;
        const logoW = Math.min(logoH * logo.ratio, W - 20);
        doc.addImage(logo.dataUrl, "PNG", 10, headerBottom, logoW, logoH);
        // The name sits beside the logo when there's room for it, since
        // a logo alone often isn't legible at 10mm.
        if (store?.name && W - 20 - logoW > 24) {
          doc.setFontSize(8);
          doc.setTextColor(110, 110, 110);
          doc.text(store.name, 10 + logoW + 4, headerBottom + 6.5);
          doc.setTextColor(0, 0, 0);
        }
        headerBottom += logoH + 4;
      } else if (store?.name) {
        doc.setFontSize(9);
        doc.setTextColor(110, 110, 110);
        doc.text(doc.splitTextToSize(store.name, W - 20), 10, headerBottom + 3);
        doc.setTextColor(0, 0, 0);
        headerBottom += 7;
      } else {
        // No branding at all — keep the original spacing exactly, so a
        // store without a logo gets the ticket it always got.
        headerBottom = 22;
      }

      doc.setFontSize(13);
      const titleLines = doc.splitTextToSize(t.productTitle, W - 20);
      const titleY = headerBottom + 6;
      doc.text(titleLines, 10, titleY);

      const ticketTypeY = titleY + titleLines.length * 6 + 1;
      if (ticketType) {
        doc.setFontSize(10);
        doc.setTextColor(26, 156, 77);
        doc.text(`Ticket type: ${ticketType}`, 10, ticketTypeY);
        doc.setTextColor(0, 0, 0);
      }

      doc.setFontSize(8);
      doc.setTextColor(110, 110, 110);
      const ticketInfoY = ticketType ? ticketTypeY + 8 : headerBottom + 18;
      doc.text(`Ticket ${i + 1} of ${tickets.length}`, 10, ticketInfoY);
      if (buyer?.name) doc.text(buyer.name, 10, ticketInfoY + 5);
      doc.text(new Date(date).toLocaleString(), 10, ticketInfoY + 10);

      // Everything below flows from headerBottom rather than fixed page
      // coordinates — a store with a logo pushes the whole ticket down,
      // and a hardcoded QR position would have landed on top of the
      // buyer's own name. The offsets are the original ones measured
      // from the old fixed header, so an unbranded ticket comes out
      // pixel-identical to before.
      const qrSize = 46;
      const qrTop = ticketInfoY + 16;
      doc.addImage(qr, "PNG", (W - qrSize) / 2, qrTop, qrSize, qrSize);

      doc.setFontSize(7);
      doc.setTextColor(140, 140, 140);
      // The code is printed under the QR as a fallback: a cracked screen,
      // a bad print or a scanner that won't focus shouldn't stop someone
      // getting in, and the door can key it in by hand.
      doc.text(t.code, W / 2, qrTop + qrSize + 6, { align: "center" });
      doc.text(`Order ${orderId}`, W / 2, qrTop + qrSize + 11, {
        align: "center",
      });
      doc.setFontSize(6.5);
      doc.text(
        "Valid for one admission. Scannable at the door.",
        W / 2,
        qrTop + qrSize + 18,
        {
          align: "center",
        },
      );
    }

    return { doc, filename: `wrhse-tickets-${orderId}.pdf` };
  };

  // On a phone the PDF is built as soon as the success screen shows, not in
  // the tap: see lib/savePdf.js. The share sheet only opens straight after
  // a tap, and building the ticket PDF (the libraries, the store logo, one
  // QR per ticket) can take longer than that allows. Rebuilt whenever the
  // order changes, since the tickets and collection code arrive after the
  // screen first appears.
  const pdfRef = useRef(null);
  useEffect(() => {
    pdfRef.current = null;
    if (!completedOrder || !isMobileBrowser()) return;
    const pending = (
      completedOrder.tickets?.length ? buildTicketsPdf : buildReceiptPdf
    )(completedOrder);
    // A failed build here is retried by the tap itself.
    pending.catch(() => {});
    pdfRef.current = pending;
  }, [completedOrder]);

  // onSaved unblocks handleClose. A download can't be awaited for an actual
  // "kept the file" confirmation, so "saved" means the download was
  // triggered -- the same ceiling every download flow on the web has. A
  // closed share sheet is different: the buyer plainly didn't keep the
  // file, so they stay on this screen.
  const downloadPdf = async (build, onSaved) => {
    if (!completedOrder) return;
    let pdf;
    try {
      pdf = await (pdfRef.current ?? build(completedOrder));
    } catch {
      pdfRef.current = null;
      showToast("Could not create the PDF. Please try again.", "error");
      return;
    }
    const result = await savePdf(pdf.doc, pdf.filename);
    if (result === "retry") {
      showToast("Your file is ready. Tap download again to save it.", "info");
      return;
    }
    if (result !== "cancelled") onSaved();
  };

  const handleDownloadTickets = () => {
    if (!completedOrder?.tickets?.length) return;
    downloadPdf(buildTicketsPdf, () => setTicketsDownloaded(true));
  };

  const handleDownloadReceipt = () =>
    downloadPdf(buildReceiptPdf, () => setReceiptDownloaded(true));

  const handleCheckoutClick = () => {
    if (!getActiveProvider() || !walletAddress) {
      showToast("Please connect your wallet first.", "error");
      return;
    }
    setOpen(true);
  };

  // ─── Render ───────────────────────────────────────────────────────────────
  const isEmpty = !products || products.length === 0;

  // An event purchase, i.e. one wrhseapi minted admissions for. Decided by
  // whether tickets came back on the order, not by anything about the
  // products, so the success screen can never offer a ticket download for
  // an order that has none to download.
  const hasTickets = completedOrder?.tickets?.length > 0;
  // Same shape as recordingOrder's own gate, for the window after: blocks
  // every dismiss route until the download has actually run once. An
  // order without tickets is gated on its receipt instead, because that's
  // where its collection code lives — see handleClose.
  const mustDownloadFirst = hasTickets
    ? !ticketsDownloaded
    : Boolean(completedOrder?.collectionCode) && !receiptDownloaded;

  return (
    <>
      <div className="cartOverlay" onClick={onClose} aria-hidden="true" />
      <div className="cart">
        <div className="cartHeader">
          <h1>Your cart{!isEmpty && ` (${products.length})`}</h1>
          <button
            type="button"
            className="cartClose"
            onClick={onClose}
            aria-label="Close cart"
          >
            <CloseIcon fontSize="small" />
          </button>
        </div>

        {isEmpty ? (
          <div className="cartEmpty">
            <ShoppingCartOutlinedIcon />
            <p>Your cart is empty</p>
            <span>Add something you like and it'll show up here.</span>
          </div>
        ) : (
          <>
            <div className="cartItems">
              {products.map((item) => (
                <div className="item" key={item.id}>
                  <img src={item.img || ""} alt="" />
                  <div className="details">
                    <h2>{item.title}</h2>
                    {EVENT_STAGE_LABELS[item.eventStage] && (
                      <div className="ticketType">
                        Ticket type: {EVENT_STAGE_LABELS[item.eventStage]}
                      </div>
                    )}
                    <div className="qtyStepper">
                      <button
                        type="button"
                        onClick={() =>
                          dispatch(
                            updateQuantity({
                              id: item.id,
                              quantity: item.quantity - 1,
                            }),
                          )
                        }
                        aria-label={`Decrease quantity of ${item.title}`}
                      >
                        <RemoveIcon fontSize="inherit" />
                      </button>
                      <span>{item.quantity}</span>
                      <button
                        type="button"
                        onClick={() =>
                          dispatch(
                            updateQuantity({
                              id: item.id,
                              quantity: item.quantity + 1,
                            }),
                          )
                        }
                        aria-label={`Increase quantity of ${item.title}`}
                      >
                        <AddIcon fontSize="inherit" />
                      </button>
                    </div>
                    <div className="price">${formatUsdc(item.price)} USDC</div>
                  </div>
                  <button
                    type="button"
                    className="delete"
                    aria-label={`Remove ${item.title}`}
                    onClick={() => dispatch(removeItem(item.id))}
                  >
                    <DeleteOutlinedIcon fontSize="small" />
                  </button>
                </div>
              ))}
            </div>

            <div className="totals">
              <div className="total">
                <span>Subtotal</span>
                <span>${netAmount().toFixed(2)} USDC</span>
              </div>
              <div className="total">
                <span>VAT (16%)</span>
                <span>${vatAmount().toFixed(2)} USDC</span>
              </div>
              <div className="total">
                <span>Transaction fee (1.6%)</span>
                <span>${transactionFee().toFixed(2)} USDC</span>
              </div>
              {isConsignmentOrder() && (
                <div className="total">
                  <span>Supplier settlement (est.)</span>
                  <span>${totalSupplierAmount().toFixed(2)} USDC</span>
                </div>
              )}
              <div className="total grandTotal">
                <span>Total</span>
                <span>${totalAmount().toFixed(2)} USDC</span>
              </div>
            </div>

            <button className="checkoutBtn" onClick={handleCheckoutClick}>
              Proceed to checkout
            </button>

            <button className="reset" onClick={() => dispatch(resetCart())}>
              Reset cart
            </button>
          </>
        )}
      </div>

      {/* ── CHECKOUT DIALOG ── */}
      <Dialog
        open={open}
        onClose={handleClose}
        PaperProps={{ className: "paymentDialogPaper" }}
      >
        {/* SUCCESS SCREEN */}
        {step === STEP.SUCCESS && (
          <>
            {/* No close affordance while the order is still being recorded
                (recordOrder is what mints the admissions, so there is a
                window — short, but real on a slow connection — where the
                ticket download does not exist yet), and none again once it
                does until the buyer has actually triggered that download.
                Closing either window drops completedOrder and the buyer
                loses the only chance they get to save the PDF; the codes
                are never handed to the client again. */}
            <div className="paymentDialogHeader paymentDialogHeader--minimal">
              {!recordingOrder && !mustDownloadFirst && (
                <button
                  type="button"
                  className="paymentDialogClose"
                  onClick={handleClose}
                  aria-label="Close"
                >
                  <CloseIcon fontSize="small" />
                </button>
              )}
            </div>
            <DialogContent className="paymentDialogContent" sx={{ pt: 0 }}>
              <Box
                display="flex"
                flexDirection="column"
                alignItems="center"
                textAlign="center"
                py={1}
                gap={1.5}
              >
                <CheckCircleOutlineIcon
                  sx={{ fontSize: 56, color: "success.main" }}
                />
                <Typography variant="h5" fontWeight={700}>
                  Payment Successful!
                </Typography>
                <Typography variant="body1" color="text.secondary">
                  Your order has been confirmed. A confirmation email has been
                  sent to <strong>{customer.email}</strong> with your order
                  details.
                </Typography>
                {txSignature && (
                  <Typography variant="caption" color="text.disabled">
                    Tx:{" "}
                    <Link
                      href={`https://solscan.io/tx/${txSignature}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={txSignature}
                      underline="hover"
                      sx={{
                        fontWeight: 600,
                        color: "primary.main",
                        "&:hover": { color: "primary.dark" },
                      }}
                    >
                      {txSignature.slice(0, 16)}…
                    </Link>
                  </Typography>
                )}
                {orderRecordFailed && (
                  <Alert severity="warning" sx={{ mt: 2, textAlign: "left" }}>
                    Your payment went through, but we couldn&apos;t save the
                    order record. If this purchase included event tickets, email{" "}
                    <strong>main@habixgroup.top</strong> with your transaction
                    signature and we&apos;ll issue them.
                  </Alert>
                )}
                {/* This is the only chance to save the PDF — the codes
                    aren't handed to the client again after this screen
                    closes — so the screen says so rather than leaving the
                    buyer to wonder why Done won't respond. */}
                {mustDownloadFirst && (
                  <Typography variant="caption" color="text.disabled">
                    {hasTickets
                      ? `Download your ticket${
                          completedOrder.tickets.length > 1 ? "s" : ""
                        } to continue — this is the only chance to save them.`
                      : "Download your receipt to continue — it carries the QR the seller scans when you collect, and this is the only chance to save it."}
                  </Typography>
                )}
              </Box>
            </DialogContent>
            {/* Stacked full-width rather than a row: side by side in an
                xs dialog these wrapped mid-label ("Download / ticket"),
                and the download is the one thing the buyer must not miss
                on this screen. */}
            <DialogActions className="paymentDialogActions paymentSuccessActions">
              {hasTickets && (
                <Button
                  className="paymentDoneBtn"
                  onClick={handleDownloadTickets}
                >
                  {completedOrder.tickets.length > 1
                    ? `Download ${completedOrder.tickets.length} tickets`
                    : "Download ticket"}
                </Button>
              )}
              {/* An event order's receipt is deliberately not offered. The
                  ticket PDF already carries the order id, the amount and
                  the buyer's details, so a second document duplicates it —
                  and offering both invites someone to arrive at the door
                  holding the receipt, which has no QR and admits nobody.
                  For a non-event order the receipt is the opposite of
                  optional: it carries the collection QR, so it gets the
                  primary button. */}
              {completedOrder && !hasTickets && (
                <Button
                  className={
                    mustDownloadFirst ? "paymentDoneBtn" : "paymentCancelBtn"
                  }
                  onClick={handleDownloadReceipt}
                >
                  Download receipt
                </Button>
              )}
              {/* Disabled, not hidden, for the same windows the × is: the
                  screen would otherwise have no button at all and read as
                  frozen. The label says what it is waiting for. */}
              <Button
                className={
                  hasTickets || completedOrder
                    ? "paymentCancelBtn"
                    : "paymentDoneBtn"
                }
                onClick={handleClose}
                disabled={recordingOrder || mustDownloadFirst}
              >
                {recordingOrder
                  ? "Finalising…"
                  : mustDownloadFirst
                    ? "Download to continue"
                    : "Done"}
              </Button>
            </DialogActions>
          </>
        )}

        {/* STEP 1 — payment method, against the order summary */}
        {step === STEP.METHOD && (
          <>
            <div className="paymentDialogHeader">
              <Typography variant="h6" className="paymentDialogTitle">
                WRHSE Payment Checkout
              </Typography>
              <button
                type="button"
                className="paymentDialogClose"
                onClick={handleClose}
                aria-label="Close"
              >
                <CloseIcon fontSize="small" />
              </button>
            </div>
            <DialogContent className="paymentDialogContent" sx={{ pt: 0 }}>
              <Box className="walletStatusRow">
                <span className="walletStatusLabel">Wallet</span>
                <span className="walletStatusValue">
                  {walletAddress
                    ? `${walletAddress.slice(0, 6)}…${walletAddress.slice(-4)}`
                    : "Not connected"}
                </span>
              </Box>

              {error && (
                <Alert severity="error" sx={{ mb: 2 }}>
                  {error}
                </Alert>
              )}

              <Box className="orderSummaryCard">
                {products.map((item) =>
                  EVENT_STAGE_LABELS[item.eventStage] ? (
                    <div className="summaryRow ticketSummaryRow" key={item.id}>
                      <span>{item.title}</span>
                      <strong>
                        Ticket type: {EVENT_STAGE_LABELS[item.eventStage]}
                      </strong>
                    </div>
                  ) : null,
                )}
                <div className="summaryRow">
                  <span>Subtotal</span>
                  <span>{netAmount().toFixed(2)} USDC</span>
                </div>
                <div className="summaryRow">
                  <span>VAT (16%)</span>
                  <span>{vatAmount().toFixed(2)} USDC</span>
                </div>
                <div className="summaryRow">
                  <span>Transaction fee (1.6%)</span>
                  <span>{transactionFee().toFixed(2)} USDC</span>
                </div>
                {isConsignmentOrder() && (
                  <div className="summaryRow">
                    <span>Supplier settlement (est.)</span>
                    <span>{totalSupplierAmount().toFixed(2)} USDC</span>
                  </div>
                )}
                <div className="summaryRow summaryTotal">
                  <span>Total to pay</span>
                  <span>{totalAmount().toFixed(2)} USDC</span>
                </div>
                {paymentMethod !== "USDC" && (
                  <div className="summaryNote">
                    Or the {paymentMethod} equivalent — the exact amount is
                    calculated by the payment gateway when you pay.
                  </div>
                )}
              </Box>

              <FormControl
                fullWidth
                margin="dense"
                size="small"
                className="modernField"
              >
                <InputLabel id="payment-method-label">Pay with</InputLabel>
                <Select
                  labelId="payment-method-label"
                  label="Pay with"
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                >
                  <MenuItem value="USDC">USDC</MenuItem>
                  <MenuItem value="HBX">$HBX</MenuItem>
                  <MenuItem value="USDT">USDT</MenuItem>
                </Select>
              </FormControl>
            </DialogContent>

            <DialogActions className="paymentDialogActions">
              <Button className="paymentCancelBtn" onClick={handleClose}>
                Cancel
              </Button>
              <Button
                className="paymentDoneBtn"
                disabled={!walletAddress}
                onClick={handleNext}
              >
                Next
              </Button>
            </DialogActions>
          </>
        )}

        {/* STEP 2 — delivery details, right before the actual pay action */}
        {step === STEP.DETAILS && (
          <>
            <div className="paymentDialogHeader">
              <button
                type="button"
                className="paymentDialogBack"
                onClick={() => setStep(STEP.METHOD)}
                disabled={loading}
                aria-label="Back"
              >
                <ArrowBackIcon fontSize="small" />
              </button>
              <Typography variant="h6" className="paymentDialogTitle">
                Delivery Details
              </Typography>
              <button
                type="button"
                className="paymentDialogClose"
                onClick={handleClose}
                disabled={loading}
                aria-label="Close"
              >
                <CloseIcon fontSize="small" />
              </button>
            </div>
            <DialogContent className="paymentDialogContent" sx={{ pt: 0 }}>
              <Box className="orderSummaryCard orderSummaryCard--compact">
                <div className="summaryRow summaryTotal">
                  <span>Total to pay</span>
                  <span>
                    {totalAmount().toFixed(2)} USDC
                    {paymentMethod !== "USDC" && ` (${paymentMethod})`}
                  </span>
                </div>
              </Box>

              {eligibilityStatus === "checking" && (
                <Alert
                  severity="info"
                  icon={<CircularProgress size={16} />}
                  sx={{ mb: 1 }}
                >
                  Verifying wallet eligibility…
                </Alert>
              )}
              {eligibilityStatus === "approved" && (
                <Alert severity="success" sx={{ mb: 1 }}>
                  Wallet verified — you're eligible to pay.
                </Alert>
              )}
              {eligibilityStatus === "rejected" && (
                <Alert severity="error" sx={{ mb: 1 }}>
                  This wallet is not eligible to complete a transaction. Connect
                  a different wallet or contact{" "}
                  <a href="mailto:main@habixgroup.top">main@habixgroup.top</a>.
                </Alert>
              )}

              {error && (
                <Alert severity="error" sx={{ mb: 2 }}>
                  {error}
                </Alert>
              )}

              {/* Country is never a field the buyer fills in — it's
                  detected (see detectedCountry above) and gates this whole
                  step. Not one of SUPPORTED_COUNTRIES means no delivery
                  fields and no working Pay button (see its disabled prop
                  below), full stop — not a country picker that would let
                  an order get placed WRHSE can't actually fulfill. */}
              {countryEligible === null ? (
                <Box sx={{ display: "flex", justifyContent: "center", py: 3 }}>
                  <CircularProgress size={24} />
                </Box>
              ) : countryEligible === false ? (
                <Alert severity="error" sx={{ mb: 1 }}>
                  WRHSE doesn't currently deliver to your location. We ship to{" "}
                  {SUPPORTED_COUNTRIES.map(getCountryName).join(", ")}.
                </Alert>
              ) : (
                <>
                  {locationsFailed && (
                    <Alert severity="error" sx={{ mb: 1 }}>
                      Couldn&apos;t load the delivery location list. Check your
                      connection and reopen the cart — you can&apos;t complete
                      an order without picking a province and city.
                    </Alert>
                  )}

                  {/* Two-column grid (one column on narrow phones, see
                      Cart.scss). The fields were previously six full-width
                      rows stacked at rows={3} for the address, which ran
                      past the fold on a laptop — the buyer had to scroll a
                      dialog to find the Pay button. Pairing the short
                      fields and dropping the address to two rows fits the
                      whole step, consent included, without scrolling. */}
                  <div className="deliveryFormGrid">
                    <TextField
                      className="modernField"
                      size="small"
                      label="Full Name"
                      fullWidth
                      value={customer.name}
                      onChange={(e) =>
                        setCustomer({ ...customer, name: e.target.value })
                      }
                      disabled={loading}
                    />
                    <TextField
                      className="modernField"
                      size="small"
                      label="Phone Number"
                      fullWidth
                      value={customer.phone}
                      onChange={(e) =>
                        setCustomer({ ...customer, phone: e.target.value })
                      }
                      disabled={loading}
                    />

                    {/* Full width — an email is the one field here that
                        routinely outruns half a dialog. */}
                    <TextField
                      className="modernField deliveryFormGrid__wide"
                      size="small"
                      label="Email Address"
                      type="email"
                      fullWidth
                      value={customer.email}
                      onChange={(e) =>
                        setCustomer({ ...customer, email: e.target.value })
                      }
                      disabled={loading}
                    />

                    <FormControl
                      fullWidth
                      size="small"
                      className="modernField"
                      disabled={loading}
                    >
                      <InputLabel id="province-label">
                        Province / State
                      </InputLabel>
                      <Select
                        labelId="province-label"
                        label="Province / State"
                        value={customer.province}
                        onChange={(e) =>
                          setCustomer((c) => ({
                            ...c,
                            province: e.target.value,
                            city: "",
                          }))
                        }
                      >
                        {provinces.map((p) => (
                          <MenuItem key={p.isoCode} value={p.isoCode}>
                            {p.name}
                          </MenuItem>
                        ))}
                      </Select>
                    </FormControl>

                    {/* Autocomplete (searchable), not a plain Select — a few
                        of these states have well over a thousand cities
                        (Texas alone has 1,277 in this dataset), which is
                        unusable as a plain scrolling dropdown. */}
                    <Autocomplete
                      className="modernField"
                      size="small"
                      options={cities}
                      value={customer.city || null}
                      onChange={(_e, newValue) =>
                        setCustomer((c) => ({ ...c, city: newValue || "" }))
                      }
                      disabled={loading || !customer.province}
                      renderInput={(params) => (
                        <TextField {...params} label="City / Town" fullWidth />
                      )}
                    />

                    {/* The old helperText below the box cost a whole line;
                        as a placeholder it says the same thing in the space
                        the field already occupies. */}
                    <TextField
                      className="modernField deliveryFormGrid__wide"
                      size="small"
                      label="Street Address"
                      placeholder="Street, building/complex, unit number"
                      fullWidth
                      multiline
                      rows={2}
                      value={customer.address}
                      onChange={(e) =>
                        setCustomer((c) => ({ ...c, address: e.target.value }))
                      }
                      disabled={loading}
                    />
                  </div>

                  {/* Payment here is an on-chain transfer: there is no
                      chargeback path and no way for WRHSE to claw a
                      transaction back once it confirms, and the goods come
                      from an independent pop-up store rather than from
                      WRHSE. The buyer has to actively acknowledge both
                      before the Pay button unlocks — see validateForm. */}
                  <FormControlLabel
                    className="deliveryConsent"
                    disabled={loading}
                    control={
                      <Checkbox
                        size="small"
                        checked={consentAccepted}
                        onChange={(e) => setConsentAccepted(e.target.checked)}
                      />
                    }
                    label={
                      <span>
                        I understand this is a crypto payment that is{" "}
                        <strong>
                          final and cannot be reversed, cancelled or refunded
                        </strong>{" "}
                        once confirmed on-chain, that the item is sold by an
                        independent store trading on WRHSE, and I accept the{" "}
                        <Link href="/terms" target="_blank" rel="noopener">
                          Terms of Service
                        </Link>{" "}
                        and{" "}
                        <Link href="/privacy" target="_blank" rel="noopener">
                          Privacy Policy
                        </Link>
                        .
                      </span>
                    }
                  />
                </>
              )}
            </DialogContent>

            <DialogActions className="paymentDialogActions">
              <Button
                className="paymentCancelBtn"
                onClick={() => setStep(STEP.METHOD)}
                disabled={loading}
              >
                Back
              </Button>
              <Button
                variant="contained"
                className="hbx-pay-btn"
                disabled={
                  !walletAddress ||
                  loading ||
                  !countryEligible ||
                  !consentAccepted
                }
                onClick={handlePayment}
                startIcon={
                  loading ? (
                    <CircularProgress size={16} color="inherit" />
                  ) : (
                    <img
                      src="/img/newivanalogo.png"
                      alt=""
                      className="hbx-pay-btn__logo"
                    />
                  )
                }
              >
                {loading
                  ? "Processing…"
                  : `Pay with ${
                      paymentMethod === "USDC"
                        ? "USDC"
                        : paymentMethod === "USDT"
                          ? "USDT"
                          : "$HBX"
                    }`}
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>
    </>
  );
};

export default Cart;
