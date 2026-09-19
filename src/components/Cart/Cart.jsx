import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import PropTypes from "prop-types";
import useBackButton from "../../hooks/useBackButton";
import usePaymentFlow from "../../hooks/usePaymentFlow";
import "./Cart.scss";
import { formatUsdc } from "../../lib/money";
import DeleteOutlinedIcon from "@mui/icons-material/DeleteOutlined";
import CloseIcon from "@mui/icons-material/Close";
import AddIcon from "@mui/icons-material/Add";
import RemoveIcon from "@mui/icons-material/Remove";
import ShoppingCartOutlinedIcon from "@mui/icons-material/ShoppingCartOutlined";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import { useSelector, useDispatch } from "react-redux";
import { removeItem, resetCart, updateQuantity } from "../../redux/cartReducer";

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
import { showToast } from "../../lib/toastStore";

import { getActiveProvider, isMobileBrowser } from "../../walletProviders";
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
import {
  netAmount,
  vatAmount,
  transactionFee,
  totalAmount,
  hbxAmount,
  isConsignmentOrder,
  totalSupplierAmount,
} from "../../lib/orderTotals";
import { buildReceiptPdf, buildTicketsPdf } from "../../lib/orderPdf";
import { buildSolscanTxUrl } from "../../lib/solanaCluster";

// Two-leg checkout: pick a payment method against the order summary first,
// then collect delivery details right before the actual pay action — each
// screen only shows what's relevant to that decision, instead of one long
// dialog with everything stacked at once.
const STEP = { METHOD: "METHOD", DETAILS: "DETAILS", SUCCESS: "SUCCESS" };

const Cart = ({ onClose }) => {
  const products = useSelector((state) => state.cart.products);
  const dispatch = useDispatch();

  const walletAddress = localStorage.getItem("walletAddress");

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
                <span>${netAmount(products).toFixed(2)} USDC</span>
              </div>
              <div className="total">
                <span>VAT (16%)</span>
                <span>${vatAmount(products).toFixed(2)} USDC</span>
              </div>
              <div className="total">
                <span>Transaction fee (1.6%)</span>
                <span>${transactionFee(products).toFixed(2)} USDC</span>
              </div>
              {isConsignmentOrder(products) && (
                <div className="total">
                  <span>Supplier settlement (est.)</span>
                  <span>${totalSupplierAmount(products).toFixed(2)} USDC</span>
                </div>
              )}
              <div className="total grandTotal">
                <span>Total</span>
                <span>${totalAmount(products).toFixed(2)} USDC</span>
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
                  {recordingOrder
                    ? "Your payment is confirmed. We are sending your receipt to "
                    : "Your order has been confirmed. Your receipt was sent to "}
                  <strong>{customer.email}.</strong>
                </Typography>
                {txSignature && (
                  <Typography variant="caption" color="text.disabled">
                    Tx:{" "}
                    <Link
                      href={buildSolscanTxUrl(txSignature)}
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
                    <Button
                      size="small"
                      sx={{ mt: 1, display: "block" }}
                      onClick={paymentFlow.retrySaveOrder}
                    >
                      Retry saving order
                    </Button>
                  </Alert>
                )}
                {/* Ticket codes are only handed to the client on this screen,
                    so make the required download state explicit. */}
                {mustDownloadFirst && (
                  <Typography variant="caption" color="text.disabled">
                    {`Download your ticket${
                      completedOrder.tickets.length > 1 ? "s" : ""
                    } to continue. This is the only chance to save them.`}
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
              {hasProducts && (
                <Button
                  className="paymentCancelBtn"
                  onClick={handleDownloadReceipt}
                >
                  Download receipt copy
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
                        Ticket stage: {EVENT_STAGE_LABELS[item.eventStage]}
                      </strong>
                    </div>
                  ) : null,
                )}
                <div className="summaryRow">
                  <span>Subtotal</span>
                  <span>{netAmount(products).toFixed(2)} USDC</span>
                </div>
                <div className="summaryRow">
                  <span>VAT (16%)</span>
                  <span>{vatAmount(products).toFixed(2)} USDC</span>
                </div>
                <div className="summaryRow">
                  <span>Transaction fee (1.6%)</span>
                  <span>{transactionFee(products).toFixed(2)} USDC</span>
                </div>
                {isConsignmentOrder(products) && (
                  <div className="summaryRow">
                    <span>Supplier settlement (est.)</span>
                    <span>{totalSupplierAmount(products).toFixed(2)} USDC</span>
                  </div>
                )}
                <div className="summaryRow summaryTotal">
                  <span>Total to pay</span>
                  <span>{totalAmount(products).toFixed(2)} USDC</span>
                </div>
                {paymentMethod === "HBX" && hbxAmount(products) !== null && (
                  <div className="summaryNote">
                    Pay {hbxAmount(products).toFixed(6)} HBX
                    <br />
                    USDC equivalent: {totalAmount(products).toFixed(2)} USDC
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
                    {paymentMethod === "HBX" && hbxAmount(products) !== null
                      ? `${hbxAmount(products).toFixed(6)} HBX`
                      : `${totalAmount(products).toFixed(2)} USDC`}
                  </span>
                </div>
                {paymentMethod === "HBX" && hbxAmount(products) !== null && (
                  <div className="summaryNote">
                    USDC equivalent: {totalAmount(products).toFixed(2)} USDC
                  </div>
                )}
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
                  Wallet verified. You're eligible to pay.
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
                  : `Pay with ${paymentMethod === "USDC" ? "USDC" : "$HBX"}`}
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>
    </>
  );
};

Cart.propTypes = {
  onClose: PropTypes.func.isRequired,
};

export default Cart;
