// @ts-nocheck
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import useBackButton from "../../hooks/useBackButton";
import useFocusTrap from "../../hooks/useFocusTrap";
import ConfirmDialog from "../ConfirmDialog/ConfirmDialog";
import usePaymentFlow from "../../hooks/usePaymentFlow";
import useEvmPaymentFlow from "../../hooks/useEvmPaymentFlow";
import { fetchCheckoutChains } from "../../api/multichainApi";
import {
  checkEvmFunds,
  connectEvmWallet,
  discoverEvmWallets,
  restoreEvmAccount,
} from "../../lib/evmWallet";
import { readPendingPayment } from "../../lib/pendingPayment";
import { readEvmAttempt } from "../../lib/evmPending";
import { EVM_CHECKOUT_ENABLED, showChainPicker } from "../../lib/evmFeature";
import { SOLANA_CLUSTER } from "../../lib/solanaCluster";
import "./Cart.scss";
import CartMethodStep from "./CartMethodStep";
import EvmMethodPanel from "./EvmMethodPanel";
import { isAdmission } from "../../lib/cinema";
import CinemaScreening from "../CinemaScreening/CinemaScreening";
import { seatsLabel } from "../../lib/cinemaSeats";
import CartDetailsStep from "./CartDetailsStep";
import CartSuccessStep from "./CartSuccessStep";
import CartScanStep from "./CartScanStep";
import CartProcessingStep from "./CartProcessingStep";
import { formatUsdc } from "../../lib/money";
import DeleteOutlinedIcon from "@mui/icons-material/DeleteOutlined";
import CloseIcon from "@mui/icons-material/Close";
import AddIcon from "@mui/icons-material/Add";
import RemoveIcon from "@mui/icons-material/Remove";
import ShoppingCartOutlinedIcon from "@mui/icons-material/ShoppingCartOutlined";
import { useSelector, useDispatch } from "react-redux";
import { removeItem, resetCart, updateQuantity } from "../../redux/cartReducer";
import { selectWalletAddress } from "../../redux/walletSlice";

import { Alert, Button, CircularProgress, Dialog } from "@mui/material";
import { showToast } from "../../lib/toastStore";

import {
  getActiveProvider,
  getStoredWalletId,
  isMobileBrowser,
} from "../../walletProviders";
import { isMwaAvailable } from "../../lib/mwaBridge";
import { savePdf } from "../../lib/savePdf";
import { detectCountry } from "../../lib/detectCountry";
import { EVENT_STAGE_LABELS } from "../../lib/eventStage";
import {
  SUPPORTED_COUNTRIES,
  getStatesOfCountry,
  getCitiesOfState,
  loadDeliveryLocations,
} from "../../lib/deliveryLocations";
import {
  netAmount,
  vatAmount,
  transactionFee,
  totalAmount,
  isConsignmentOrder,
  totalSupplierAmount,
  USDC_TO_HBX_RATE,
} from "../../lib/orderTotals";
import {
  buildReceiptPdf,
  buildTicketsPdf,
  isStaleBuildError,
  preloadPdfTools,
} from "../../lib/orderPdf";
import { cloudinaryUrl } from "../../lib/cloudinaryImage";

// The delivery fields a buyer must fill in, in form order: [key, label].
const REQUIRED_CUSTOMER_FIELDS = [
  ["name", "Full name"],
  ["email", "Email"],
  ["phone", "Phone number"],
  ["province", "Province/State"],
  ["city", "City"],
  ["address", "Street address"],
];
// The input ids in CartDetailsStep that can take focus.
const CUSTOMER_FIELD_IDS = {
  name: "checkout-name",
  email: "checkout-email",
  phone: "checkout-phone",
  address: "checkout-address",
};

// Checkout steps: payment method, then delivery details, then success.
const STEP = {
  METHOD: "METHOD",
  DETAILS: "DETAILS",
  SCAN: "SCAN",
  SUCCESS: "SUCCESS",
};
const CART_PAYMENT_METHODS = ["USDC", "HBX"];

const acceptedMethodsForProduct = (product) =>
  Array.isArray(product.acceptedPaymentMethods) &&
  product.acceptedPaymentMethods.length > 0
    ? product.acceptedPaymentMethods
    : ["USDC"];

/** @param {{ onClose: () => void }} props */
const Cart = ({ onClose }) => {
  const products = useSelector((state) => state.cart.products);
  const dispatch = useDispatch();
  const cinemaAttendance =
    products.length > 0 && products.every((p) => p.admissionKind === "CINEMA");

  const solanaWalletAddress = useSelector(selectWalletAddress);
  const [paymentChain, setPaymentChain] = useState(
    () => readEvmAttempt()?.request.paymentChain || "solana",
  );
  // EVM chains the merchant accepts. Empty for Solana-only merchants, in which
  // case none of the EVM UI appears and checkout behaves exactly as before.
  const [chains, setChains] = useState([]);
  const [evmWalletAddress, setEvmWalletAddress] = useState(null);
  const isEvm = paymentChain.startsWith("evm:");
  const walletAddress = isEvm ? evmWalletAddress : solanaWalletAddress;

  // Intent, AML check, sign/send, verification and order recording.
  const solanaPaymentFlow = usePaymentFlow();
  const evmPaymentFlow = useEvmPaymentFlow();
  const paymentFlow =
    isEvm || evmPaymentFlow.completedOrder ? evmPaymentFlow : solanaPaymentFlow;
  const {
    loading,
    error,
    eligibilityStatus,
    txSignature,
    completedOrder,
    orderRecordFailed,
    recordingOrder,
  } = paymentFlow;

  const [open, setOpen] = useState(false);
  const [staleBuild, setStaleBuild] = useState(false);
  const [step, setStep] = useState(STEP.METHOD);
  const [paymentMethod, setPaymentMethod] = useState("USDC"); // "HBX" | "USDC"
  const scanAvailable = !isEvm && !isMobileBrowser() && !isMwaAvailable();
  const [paymentMode, setPaymentModeState] = useState(
    scanAvailable && !walletAddress ? "scan" : "wallet",
  );
  // Follow the wallet (connected: pay with it; none: scan) until the buyer
  // picks a mode themselves.
  const modeChosenRef = useRef(false);
  const setPaymentMode = (mode) => {
    modeChosenRef.current = true;
    setPaymentModeState(mode);
  };
  useEffect(() => {
    if (modeChosenRef.current) return;
    setPaymentModeState(scanAvailable && !walletAddress ? "scan" : "wallet");
  }, [walletAddress, scanAvailable]);

  useEffect(() => {
    if (paymentFlow.completedOrder) {
      setStep(STEP.SUCCESS);
      setOpen(true);
    } else if (paymentFlow.scan) {
      setStep(STEP.SCAN);
      setOpen(true);
    }
  }, [paymentFlow.completedOrder, paymentFlow.scan]);
  const availablePaymentMethods = products.reduce(
    (common, product) =>
      common.filter((method) =>
        acceptedMethodsForProduct(product).includes(method),
      ),
    // EVM chains carry USDC only; HBX is a Solana token.
    CART_PAYMENT_METHODS.filter((method) => !isEvm || method === "USDC"),
  );

  useEffect(() => {
    if (!availablePaymentMethods.includes(paymentMethod)) {
      setPaymentMethod(availablePaymentMethods[0] || "USDC");
    }
  }, [availablePaymentMethods, paymentMethod]);

  const productKey = products.map((product) => product.id).join(",");
  const catalogCurrency = "USDC";
  useEffect(() => {
    // Opt-in: with the flag off, Solana checkout makes no extra request.
    if (!EVM_CHECKOUT_ENABLED || !productKey) return;
    const controller = new AbortController();
    fetchCheckoutChains(productKey.split(","), controller.signal)
      .then((ready) => {
        if (!controller.signal.aborted)
          setChains(ready.filter((chain) => chain.chain.startsWith("evm:")));
      })
      // Solana checkout never depends on this lookup, so a failure shows nothing.
      .catch(() => undefined);
    return () => controller.abort();
  }, [productKey]);
  const evmAvailable = chains.length > 0;
  // Solana is tagged as a test network too while the site runs on devnet.
  const chainOptions = [
    { chain: "solana", name: "Solana", testnet: SOLANA_CLUSTER === "devnet" },
    ...chains,
  ];
  // Solana stays the default. Other networks are offered only to a buyer whose
  // connected wallet is Phantom, the one wallet that holds Solana and EVM
  // accounts together; Solflare and the mobile wallet are Solana-only. A buyer
  // already on an EVM network (or resuming one) keeps the picker.
  const showPicker = showChainPicker({
    evmAvailable,
    solanaAddress: solanaWalletAddress,
    walletId: getStoredWalletId(),
    onEvm: isEvm,
  });

  const changeChain = async (chain) => {
    if (chain === paymentChain || loading) return;
    if (readPendingPayment("checkout") || solanaPaymentFlow.hasPendingScan()) {
      paymentFlow.showError(
        "Resolve your previous Solana payment before changing chains.",
      );
      return;
    }
    if (!(await evmPaymentFlow.checkBeforeSwitch())) return;
    setPaymentChain(chain);
    setEvmWalletAddress(null);
    // Back on Solana, restore its usual default.
    setPaymentMode(
      chain === "solana" &&
        !isMobileBrowser() &&
        !isMwaAvailable() &&
        !solanaWalletAddress
        ? "scan"
        : "wallet",
    );
    setPaymentMethod("USDC");
    // Phantom is already connected for Solana, so connect its EVM side and switch it to
    // the chosen network without another click. Failures leave the Connect button.
    if (chain.startsWith("evm:")) {
      const target = chains.find((option) => option.chain === chain);
      const [phantom] = (await discoverEvmWallets()).filter(
        (wallet) => wallet.recommended,
      );
      if (target && phantom) await connectEvm(phantom, target);
    }
  };
  const [evmWallets, setEvmWallets] = useState([]);
  useEffect(() => {
    if (!isEvm) return;
    let cancelled = false;
    discoverEvmWallets().then(async (found) => {
      // Phantom is the only wallet offered for EVM payments.
      const offered = found.filter(
        (wallet) => wallet.recommended || wallet.id === "local-test",
      );
      if (cancelled) return;
      setEvmWallets(offered);
      // After a reload, pick up the account Phantom already approved (no popup).
      if (offered[0]) {
        const restored = await restoreEvmAccount(offered[0]).catch(() => null);
        if (restored && !cancelled)
          setEvmWalletAddress((current) => current || restored);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [isEvm]);
  const connectEvm = async (
    wallet,
    target = chains.find((chain) => chain.chain === paymentChain),
  ) => {
    try {
      setEvmWalletAddress(await connectEvmWallet(target, wallet));
    } catch (error) {
      paymentFlow.showError(error.message);
    }
  };

  const [customer, setCustomer] = useState(() => ({
    name: "",
    email: "",
    phone: "",
    province: "",
    city: "",
    address: "", // street, complex, unit (free text)
    ...readEvmAttempt()?.request.customer,
  }));

  // Ticket codes are never sent again after this dialog closes, so the
  // success screen can't be dismissed until they've been downloaded once.
  const [ticketsDownloaded, setTicketsDownloaded] = useState(false);
  // The tickets PDF couldn't be built (often a stale build). The codes are
  // also in the confirmation email and can be typed in at the door, so the
  // buyer mustn't be held on this dialog by a download that can't succeed.
  const [ticketPdfFailed, setTicketPdfFailed] = useState(false);

  // Per checkout, never carried over or pre-ticked. Reset in handleClose.
  const [consentAccepted, setConsentAccepted] = useState(false);

  // Detected, not entered (detectCountry.js). undefined until known, so
  // neither the eligible nor the blocked state flashes.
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

  // null while checking. Outside SUPPORTED_COUNTRIES there are no delivery
  // fields and no Pay button.
  const countryEligible =
    detectedCountry === undefined
      ? null
      : SUPPORTED_COUNTRIES.includes(detectedCountry);

  // State/city data is one JSON file per country, loaded once the country
  // is known. Cities are derived from the chosen province.
  const [locationData, setLocationData] = useState(null);
  const [locationsFailed, setLocationsFailed] = useState(false);

  useEffect(() => {
    if (cinemaAttendance || !open || !countryEligible || locationData)
      return undefined;
    let alive = true;
    setLocationsFailed(false);
    loadDeliveryLocations(detectedCountry)
      .then((data) => {
        if (alive) setLocationData(data);
      })
      .catch((err) => {
        console.error("Could not load delivery locations:", err);
        // Without this data the required selects stay empty, so say why Pay
        // won't unlock.
        if (alive) setLocationsFailed(true);
      });
    return () => {
      alive = false;
    };
  }, [open, countryEligible, detectedCountry, locationData, cinemaAttendance]);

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

  // Every blank required field at once, in form order, so one attempt shows
  // the buyer everything left to fill in rather than one field per tap.
  const missingFields = (
    cinemaAttendance
      ? REQUIRED_CUSTOMER_FIELDS.slice(0, 3)
      : REQUIRED_CUSTOMER_FIELDS
  ).filter(([key]) => !String(customer[key] ?? "").trim());
  // Fields are marked only after a failed attempt, then clear as they fill.
  const [attemptedPay, setAttemptedPay] = useState(false);
  const invalidFields = attemptedPay ? missingFields.map(([key]) => key) : [];

  const validateForm = () => {
    if (!countryEligible)
      return "WRHSE does not currently deliver to your location.";
    if (missingFields.length)
      return `Please fill in: ${missingFields.map(([, label]) => label).join(", ")}.`;
    if (!consentAccepted)
      return "Please confirm you understand the payment is final before continuing.";
    return null;
  };

  const handleClose = useCallback(() => {
    if (loading && step !== STEP.SCAN) return;
    // Escape, backdrop click and Android back all come through here, so
    // guard here rather than only hiding the close button.
    if (recordingOrder) return;
    // Likewise, orders with tickets stay open until downloaded once.
    if (
      completedOrder?.tickets?.length > 0 &&
      !ticketsDownloaded &&
      !ticketPdfFailed
    )
      return;
    if (step === STEP.SCAN) solanaPaymentFlow.cancelScan();
    setOpen(false);
    setTimeout(() => {
      setStep(STEP.METHOD);
      setConsentAccepted(false);
      setTicketsDownloaded(false);
      setTicketPdfFailed(false);
      paymentFlow.reset();
    }, 300);
  }, [
    loading,
    step,
    recordingOrder,
    completedOrder,
    ticketsDownloaded,
    ticketPdfFailed,
    paymentFlow,
    solanaPaymentFlow,
  ]);

  // Android back closes the dialog like Escape. handleClose ignores it
  // while a payment is in flight.
  useBackButton(open, handleClose);

  // The drawer is a modal: keyboard focus stays inside it, Escape closes it
  // and the page behind doesn't scroll. While the checkout dialog is open
  // that dialog owns all three, so the drawer steps aside.
  const drawerRef = useRef(null);
  // Emptying the cart asks first; that dialog owns the keyboard meanwhile.
  const [confirmingReset, setConfirmingReset] = useState(false);
  const drawerOwnsKeyboard = !open && !confirmingReset;
  useFocusTrap(drawerRef, drawerOwnsKeyboard);
  useEffect(() => {
    if (!drawerOwnsKeyboard) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [drawerOwnsKeyboard, onClose]);
  useEffect(() => {
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    drawerRef.current?.focus();
    return () => {
      document.body.style.overflow = previousOverflow;
      if (previousFocus instanceof HTMLElement) previousFocus.focus();
    };
  }, []);

  const evmFundsCheck = async () => {
    const target = chains.find((chain) => chain.chain === paymentChain);
    const total = paymentFlow.checkoutQuote?.total ?? totalAmount(products);
    await checkEvmFunds(target, walletAddress, BigInt(Math.round(total * 1e6)));
  };

  const handleNext = async () => {
    if (!availablePaymentMethods.length) {
      paymentFlow.showError(
        "These products do not share an accepted payment currency. Remove one product before checkout.",
      );
      return;
    }
    if (paymentMode !== "scan" && !walletAddress) {
      paymentFlow.showError("Please connect your wallet first.");
      return;
    }
    // On an EVM network, say now if the wallet cannot cover the total, before the buyer
    // fills in delivery details. (A payment being resumed is checked per leg later.)
    if (isEvm && !readEvmAttempt()) {
      try {
        await evmFundsCheck();
      } catch (error) {
        paymentFlow.showError(error.message);
        return;
      }
    }
    if (isEvm) paymentFlow.showError(null);
    setStep(STEP.DETAILS);
  };

  // Collects form state and hands off to usePaymentFlow.pay.
  const handlePayment = async () => {
    if (!isEvm && readEvmAttempt()) {
      solanaPaymentFlow.showError(
        "Resolve your previous EVM payment before starting another payment.",
      );
      return;
    }
    // A saved attempt being resumed may already have paid some legs; it is checked per leg later.
    if (isEvm && walletAddress && !validateForm() && !readEvmAttempt()) {
      // Make sure the wallet is still on the chosen network (it may have been switched
      // since connecting; no popup when it already is), then check it can pay, before a
      // quote is requested or anything is shown as in progress.
      try {
        await connectEvmWallet(
          chains.find((chain) => chain.chain === paymentChain),
        );
        await evmFundsCheck();
      } catch (error) {
        paymentFlow.showError(error.message);
        return;
      }
    }
    const validationError =
      paymentMode === "scan" || walletAddress ? validateForm() : null;
    if (validationError) {
      setAttemptedPay(true);
      // Bring the first blank field into view. The province and city
      // pickers have no text input to focus, so those are marked only.
      const first = missingFields.find(([key]) => CUSTOMER_FIELD_IDS[key]);
      document
        .getElementById(first ? CUSTOMER_FIELD_IDS[first[0]] : "")
        ?.focus?.();
    }
    const pay =
      !isEvm && paymentMode === "scan"
        ? solanaPaymentFlow.scanPay
        : paymentFlow.pay;
    return pay({
      products,
      customer,
      detectedCountry,
      walletAddress,
      paymentMethod,
      ...(isEvm ? { paymentChain } : {}),
      validationError,
      onSuccess: () => setStep(STEP.SUCCESS),
      onQuoteChanged: () => setStep(STEP.METHOD),
    });
  };

  // On phones, build the PDF when the success screen appears. The share
  // sheet must open straight after a tap, and building can take longer
  // (see lib/savePdf.js). Rebuilt as tickets and codes arrive.
  // { build, pending }: which builder made the prebuilt PDF, so a tap only
  // reuses it for the same document.
  const pdfRef = useRef(null);
  useEffect(() => {
    pdfRef.current = null;
    if (!completedOrder || !isMobileBrowser()) return;
    const build = completedOrder.tickets?.length
      ? buildTicketsPdf
      : buildReceiptPdf;
    const pending = build(completedOrder);
    // A failed build here is retried by the tap itself.
    pending.catch(() => {});
    pdfRef.current = { build, pending };
  }, [completedOrder]);

  // onSaved lets the dialog close. A triggered download counts as saved;
  // a dismissed share sheet doesn't.
  const downloadPdf = async (build, onSaved, onBuildFailed = () => {}) => {
    if (!completedOrder) return;
    let pdf;
    try {
      // The prebuilt PDF is the tickets for a ticket order and the receipt
      // otherwise. Previously only tickets reused it, so a receipt was always
      // built after the tap and the share sheet often refused it.
      const cachedPdf =
        pdfRef.current?.build === build ? pdfRef.current.pending : null;
      pdf = await (cachedPdf ?? build(completedOrder));
    } catch (err) {
      pdfRef.current = null;
      onBuildFailed();
      showToast(
        isStaleBuildError(err)
          ? "WRHSE was updated while this page was open, so the PDF couldn't be created. Your order is saved and the receipt was emailed to you."
          : "Could not create the PDF. Please try again.",
        "error",
        8000,
      );
      return;
    }
    let result;
    try {
      result = await savePdf(pdf.doc, pdf.filename);
    } catch {
      showToast("Could not save the PDF. Please try again.", "error");
      return;
    }
    if (result === "retry") {
      showToast("Your file is ready. Tap download again to save it.", "info");
      return;
    }
    if (result !== "cancelled") onSaved();
  };

  const handleDownloadTickets = () => {
    if (!completedOrder?.tickets?.length) return;
    downloadPdf(
      buildTicketsPdf,
      () => setTicketsDownloaded(true),
      () => setTicketPdfFailed(true),
    );
  };

  const handleDownloadReceipt = () => {
    if (!completedOrder || !hasProducts) return;
    downloadPdf(buildReceiptPdf, () => {});
  };

  const handleCheckoutClick = () => {
    if (solanaPaymentFlow.hasPendingScan()) {
      setStep(STEP.SCAN);
      solanaPaymentFlow.resumeScan();
    } else if (
      !scanAvailable &&
      // A buyer on an EVM network connects that wallet on the next step.
      !isEvm &&
      // A merchant that accepts EVM chains lets the buyer choose one before connecting.
      !evmAvailable &&
      (!getActiveProvider() || !walletAddress)
    ) {
      showToast("Please connect your wallet first.", "error");
      return;
    }
    setOpen(true);
    preloadPdfTools()
      .then(() => setStaleBuild(false))
      .catch((err) => setStaleBuild(isStaleBuildError(err)));
  };

  // ─── Render ───────────────────────────────────────────────────────────────
  const isEmpty = !products || products.length === 0;

  // Based on the tickets returned, so we never offer an empty download.
  const hasTickets = completedOrder?.tickets?.length > 0;
  const hasProducts = completedOrder?.items?.some((item) => !isAdmission(item));
  // Only tickets are downloaded here; receipts are emailed.
  const mustDownloadFirst =
    hasTickets && !ticketsDownloaded && !ticketPdfFailed;

  return createPortal(
    <>
      <div className="cartOverlay" onClick={onClose} aria-hidden="true" />
      <div
        className="cart"
        ref={drawerRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="cart-title"
        tabIndex={-1}
      >
        <div className="cartHeader">
          <h2 id="cart-title">
            Your cart{!isEmpty && ` (${products.length})`}
          </h2>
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
                  <img
                    src={cloudinaryUrl(item.img, 168) || ""}
                    alt=""
                    width={56}
                    height={68}
                    loading="lazy"
                  />
                  <div className="details">
                    <h2>{item.title}</h2>
                    {EVENT_STAGE_LABELS[item.eventStage] && (
                      <div className="ticketType">
                        Ticket stage: {EVENT_STAGE_LABELS[item.eventStage]}
                      </div>
                    )}
                    {item.seatIds ? (
                      <div className="ticketType">
                        {item.seatIds.length === 1 ? "Seat" : "Seats"}:{" "}
                        {seatsLabel(item.seatIds)}
                      </div>
                    ) : (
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
                    )}
                    <div className="price">
                      ${formatUsdc(item.price)} {catalogCurrency}
                    </div>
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
                <span>
                  ${formatUsdc(netAmount(products))} {catalogCurrency}
                </span>
              </div>
              <div className="total">
                <span>VAT (16%)</span>
                <span>
                  ${formatUsdc(vatAmount(products))} {catalogCurrency}
                </span>
              </div>
              <div className="total">
                <span>Transaction fee (1.6%)</span>
                <span>
                  ${formatUsdc(transactionFee(products))} {catalogCurrency}
                </span>
              </div>
              {isConsignmentOrder(products) && (
                <div className="total">
                  <span>Supplier settlement (est.)</span>
                  <span>
                    ${formatUsdc(totalSupplierAmount(products))}{" "}
                    {catalogCurrency}
                  </span>
                </div>
              )}
              <div className="total grandTotal">
                <span>Total</span>
                <span>
                  ${formatUsdc(totalAmount(products))} {catalogCurrency}
                </span>
              </div>
            </div>

            <button className="checkoutBtn" onClick={handleCheckoutClick}>
              Proceed to checkout
            </button>

            <button className="reset" onClick={() => setConfirmingReset(true)}>
              Reset cart
            </button>
          </>
        )}
      </div>

      <ConfirmDialog
        open={confirmingReset}
        title="Empty your cart?"
        message="Every item will be removed from your cart."
        confirmLabel="Empty cart"
        onConfirm={() => {
          dispatch(resetCart());
          setConfirmingReset(false);
        }}
        onClose={() => setConfirmingReset(false)}
      />

      {/* ── CHECKOUT DIALOG ── */}
      <Dialog
        open={open}
        onClose={handleClose}
        PaperProps={{ className: "paymentDialogPaper" }}
      >
        {staleBuild && step !== STEP.SUCCESS && (
          <Alert
            severity="warning"
            action={
              <Button
                color="inherit"
                size="small"
                onClick={() => window.location.reload()}
              >
                Reload
              </Button>
            }
          >
            WRHSE was updated. Reload before paying so your receipt and tickets
            can be saved. Your cart is kept.
          </Alert>
        )}
        {step === STEP.SUCCESS && (
          <CartSuccessStep
            recordingOrder={recordingOrder}
            mustDownloadFirst={mustDownloadFirst}
            handleClose={handleClose}
            customer={completedOrder?.customer || customer}
            txSignature={txSignature}
            orderRecordFailed={orderRecordFailed}
            retrySaveOrder={paymentFlow.retrySaveOrder}
            completedOrder={completedOrder}
            hasTickets={hasTickets}
            ticketPdfFailed={ticketPdfFailed}
            hasProducts={hasProducts}
            handleDownloadTickets={handleDownloadTickets}
            handleDownloadReceipt={handleDownloadReceipt}
          />
        )}
        {step === STEP.METHOD && (
          <CartMethodStep
            walletAddress={walletAddress}
            products={products}
            checkoutQuote={paymentFlow.checkoutQuote}
            topSlot={
              showPicker ? (
                <EvmMethodPanel
                  options={chainOptions}
                  paymentChain={paymentChain}
                  onChangeChain={changeChain}
                  isEvm={isEvm}
                  evmChain={chains.find(
                    (chain) => chain.chain === paymentChain,
                  )}
                  wallets={evmWallets}
                  walletAddress={evmWalletAddress}
                  onConnect={connectEvm}
                />
              ) : null
            }
            availablePaymentMethods={availablePaymentMethods}
            paymentMethod={paymentMethod}
            setPaymentMethod={setPaymentMethod}
            error={error}
            handleClose={handleClose}
            handleNext={handleNext}
            scanAvailable={scanAvailable}
            paymentMode={paymentMode}
            setPaymentMode={setPaymentMode}
          />
        )}
        {step === STEP.DETAILS && paymentFlow.paymentStage && (
          <CartProcessingStep
            stage={paymentFlow.paymentStage}
            network={
              isEvm
                ? chains.find((chain) => chain.chain === paymentChain)?.name
                : undefined
            }
            detail={isEvm ? paymentFlow.stage : null}
            total={paymentFlow.checkoutQuote?.total ?? totalAmount(products)}
            paymentMethod={paymentMethod}
            hbxTotal={
              USDC_TO_HBX_RATE > 0
                ? (paymentFlow.checkoutQuote?.total ?? totalAmount(products)) *
                  USDC_TO_HBX_RATE
                : null
            }
          />
        )}
        {step === STEP.DETAILS && !paymentFlow.paymentStage && (
          <>
            <CartDetailsStep
              attendanceOnly={cinemaAttendance}
              summary={
                cinemaAttendance ? (
                  <div className="cinemaCheckoutSummary">
                    <CinemaScreening cinema={products[0].cinema} />
                  </div>
                ) : null
              }
              customer={customer}
              setCustomer={setCustomer}
              countryEligible={countryEligible}
              locationsFailed={locationsFailed}
              loading={loading}
              provinces={provinces}
              cities={cities}
              consentAccepted={consentAccepted}
              setConsentAccepted={setConsentAccepted}
              handleClose={handleClose}
              handleBack={() => setStep(STEP.METHOD)}
              handlePayment={handlePayment}
              error={error}
              paymentStage={paymentFlow.stage}
              eligibilityStatus={eligibilityStatus}
              scanMode={paymentMode === "scan"}
              invalidFields={invalidFields}
            />
          </>
        )}
        {step === STEP.SCAN && !paymentFlow.scan && (
          <div className="paymentFinalising" role="status" aria-live="polite">
            <CircularProgress size={20} thickness={5} />
            <span>Reopening your QR payment…</span>
          </div>
        )}
        {step === STEP.SCAN && paymentFlow.scan && (
          <CartScanStep
            scan={paymentFlow.scan}
            waiting={paymentFlow.scanWaiting}
            loading={loading}
            error={error}
            onClose={handleClose}
            onRecheck={paymentFlow.resumeScan}
            // Clearing an expired code only returns to the cart, so it can retry itself.
            autoReleaseMs={20_000}
            onNewCode={async () => {
              if (await paymentFlow.newScan()) {
                setPaymentMode("scan");
                setConsentAccepted(false);
                setStep(STEP.METHOD);
              }
            }}
          />
        )}
      </Dialog>
    </>,
    document.body,
  );
};

export default Cart;
