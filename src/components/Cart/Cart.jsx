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
import usePaymentFlow from "../../hooks/usePaymentFlow";
import "./Cart.scss";
import CartMethodStep from "./CartMethodStep";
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

import { getActiveProvider, isMobileBrowser } from "../../walletProviders";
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

  const walletAddress = useSelector(selectWalletAddress);

  // Intent, AML check, sign/send, verification and order recording.
  const paymentFlow = usePaymentFlow();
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
  const scanAvailable = !isMobileBrowser() && !isMwaAvailable();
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
    CART_PAYMENT_METHODS,
  );

  useEffect(() => {
    if (!availablePaymentMethods.includes(paymentMethod)) {
      setPaymentMethod(availablePaymentMethods[0] || "USDC");
    }
  }, [availablePaymentMethods, paymentMethod]);

  const [customer, setCustomer] = useState({
    name: "",
    email: "",
    phone: "",
    province: "",
    city: "",
    address: "", // street, complex, unit (free text)
  });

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
    if (!open || !countryEligible || locationData) return undefined;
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
  }, [open, countryEligible, detectedCountry, locationData]);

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
    if (step === STEP.SCAN) paymentFlow.cancelScan();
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
  ]);

  // Android back closes the dialog like Escape. handleClose ignores it
  // while a payment is in flight.
  useBackButton(open, handleClose);

  const handleNext = () => {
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
    setStep(STEP.DETAILS);
  };

  // Collects form state and hands off to usePaymentFlow.pay.
  const handlePayment = () => {
    const validationError =
      paymentMode === "scan" || walletAddress ? validateForm() : null;
    const pay = paymentMode === "scan" ? paymentFlow.scanPay : paymentFlow.pay;
    return pay({
      products,
      customer,
      detectedCountry,
      walletAddress,
      paymentMethod,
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
    if (paymentFlow.hasPendingScan()) {
      setStep(STEP.SCAN);
      paymentFlow.resumeScan();
    } else if (!scanAvailable && (!getActiveProvider() || !walletAddress)) {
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
  const hasProducts = completedOrder?.items?.some((item) => !item.eventStage);
  // Only tickets are downloaded here; receipts are emailed.
  const mustDownloadFirst =
    hasTickets && !ticketsDownloaded && !ticketPdfFailed;

  return createPortal(
    <>
      <div className="cartOverlay" onClick={onClose} aria-hidden="true" />
      <div className="cart">
        <div className="cartHeader">
          <h2>Your cart{!isEmpty && ` (${products.length})`}</h2>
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
                        Ticket stage: {EVENT_STAGE_LABELS[item.eventStage]}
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
                <span>${formatUsdc(netAmount(products))} USDC</span>
              </div>
              <div className="total">
                <span>VAT (16%)</span>
                <span>${formatUsdc(vatAmount(products))} USDC</span>
              </div>
              <div className="total">
                <span>Transaction fee (1.6%)</span>
                <span>${formatUsdc(transactionFee(products))} USDC</span>
              </div>
              {isConsignmentOrder(products) && (
                <div className="total">
                  <span>Supplier settlement (est.)</span>
                  <span>${formatUsdc(totalSupplierAmount(products))} USDC</span>
                </div>
              )}
              <div className="total grandTotal">
                <span>Total</span>
                <span>${formatUsdc(totalAmount(products))} USDC</span>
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
          <CartDetailsStep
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
            eligibilityStatus={eligibilityStatus}
            scanMode={paymentMode === "scan"}
          />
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
