// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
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
import { formatUsdc } from "../../lib/money";
import DeleteOutlinedIcon from "@mui/icons-material/DeleteOutlined";
import CloseIcon from "@mui/icons-material/Close";
import AddIcon from "@mui/icons-material/Add";
import RemoveIcon from "@mui/icons-material/Remove";
import ShoppingCartOutlinedIcon from "@mui/icons-material/ShoppingCartOutlined";
import { useSelector, useDispatch } from "react-redux";
import { removeItem, resetCart, updateQuantity } from "../../redux/cartReducer";
import { selectWalletAddress } from "../../redux/walletSlice";

import { Dialog } from "@mui/material";
import { showToast } from "../../lib/toastStore";

import { getActiveProvider, isMobileBrowser } from "../../walletProviders";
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
} from "../../lib/orderTotals";
import { buildReceiptPdf, buildTicketsPdf } from "../../lib/orderPdf";

// Two-leg checkout: pick a payment method against the order summary first,
// then collect delivery details right before the actual pay action — each
// screen only shows what's relevant to that decision, instead of one long
// dialog with everything stacked at once.
const STEP = { METHOD: "METHOD", DETAILS: "DETAILS", SUCCESS: "SUCCESS" };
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

  // Payment/blockchain execution (intent creation, AML eligibility,
  // build+sign+broadcast, verification, order recording) lives in this
  // hook — see usePaymentFlow.js for why that's split out of this
  // component.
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
  const [step, setStep] = useState(STEP.METHOD);
  const [paymentMethod, setPaymentMethod] = useState("USDC"); // "HBX" | "USDC"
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
    address: "", // street, complex, unit — free text
  });

  // Same reasoning as recordingOrder, for the window AFTER the tickets
  // exist: the codes are never handed to the client again once this
  // dialog closes (see order.controller.js's own comment on the same
  // point), so every way out of the success screen stays blocked until
  // handleDownloadTickets has actually run once. Once it has, closing
  // without having kept the file is the buyer's own risk from there --
  // this only guards the one chance they get, not every subsequent one.
  const [ticketsDownloaded, setTicketsDownloaded] = useState(false);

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
  // States and cities are standalone JSON per country. Fetch only after the
  // delivery country is known, so a buyer downloads one market, not all 21.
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
        // Surfaced rather than swallowed: without this chunk the province
        // and city selects are empty, and validateForm requires both — so
        // the buyer would otherwise face a Pay button that can never
        // unlock, with nothing on screen explaining why.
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

  // Payment intent creation, AML eligibility, and the on-chain build/sign/
  // verify sequence all live in usePaymentFlow (see the hook for why).

  // Order-total math (VAT, transaction fee, consignment/supplier split) and
  // PDF generation are pure functions with no React dependency — see
  // lib/orderTotals.js and lib/orderPdf.js. Every call site below now
  // passes `products` explicitly instead of closing over component state.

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
    setOpen(false);
    setTimeout(() => {
      setStep(STEP.METHOD);
      setConsentAccepted(false);
      setTicketsDownloaded(false);
      paymentFlow.reset();
    }, 300);
  }, [loading, recordingOrder, completedOrder, ticketsDownloaded, paymentFlow]);

  // Android's back gesture closes the checkout dialog, matching what
  // Escape already does on desktop. handleClose's own `loading` guard is
  // what keeps back from abandoning a payment that is mid-flight -- during
  // a signature or a broadcast it consumes the press and does nothing,
  // which is the correct behaviour here.
  useBackButton(open, handleClose);

  const handleNext = () => {
    if (!availablePaymentMethods.length) {
      paymentFlow.showError(
        "These products do not share an accepted payment currency. Remove one product before checkout.",
      );
      return;
    }
    if (!walletAddress) {
      paymentFlow.showError("Please connect your wallet first.");
      return;
    }
    setStep(STEP.DETAILS);
  };

  // ─── Buyer-paid payment ────────────────────────────────────────────────────
  // The actual intent creation, eligibility check, and build/sign/verify
  // sequence live in usePaymentFlow.pay — see that hook for the full
  // three-step explanation of the buyer-paid flow against
  // ivanaservertenant. This just gathers what the hook needs from local
  // form state and hands off.
  const handlePayment = () => {
    const validationError = !walletAddress ? null : validateForm();
    return paymentFlow.pay({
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
      // The mobile prebuild is reserved for the ticket PDF. A mixed order
      // can also request its receipt, which must build independently.
      const cachedPdf = build === buildTicketsPdf ? pdfRef.current : null;
      pdf = await (cachedPdf ?? build(completedOrder));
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

  const handleDownloadReceipt = () => {
    if (!completedOrder || !hasProducts) return;
    downloadPdf(buildReceiptPdf, () => {});
  };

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
  const hasProducts = completedOrder?.items?.some((item) => !item.eventStage);
  // Tickets are the only downloadable artifact. Product receipts, including
  // their collection QR, are sent by recordOrder to the buyer's email.
  const mustDownloadFirst = hasTickets && !ticketsDownloaded;

  return createPortal(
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
        {step === STEP.SUCCESS && (
          <CartSuccessStep
            recordingOrder={recordingOrder}
            mustDownloadFirst={mustDownloadFirst}
            handleClose={handleClose}
            customer={customer}
            txSignature={txSignature}
            orderRecordFailed={orderRecordFailed}
            retrySaveOrder={paymentFlow.retrySaveOrder}
            completedOrder={completedOrder}
            hasTickets={hasTickets}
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
          />
        )}
        {step === STEP.DETAILS && (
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
          />
        )}
      </Dialog>
    </>,
    document.body,
  );
};

export default Cart;
