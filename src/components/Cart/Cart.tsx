import React, { useState } from "react";
import { createPortal } from "react-dom";
import "./Cart.scss";
import { useSelector, useDispatch } from "react-redux";
import { selectWalletAddress } from "../../redux/walletSlice";
import type { RootState } from "../../redux/store";
import useCartPdf from "./useCartPdf";
import useCartPaymentChain from "./useCartPaymentChain";
import useDeliveryForm from "./useDeliveryForm";
import useCheckoutSteps from "./useCheckoutSteps";
import CartContents from "./CartContents";
import useCartActions from "./useCartActions";
import { STEP } from "./cartConstants";
import { isCinemaCart, isFoodCart } from "../../redux/cartReducer";
/** @param {{ onClose: () => void }} props */
const Cart = ({ onClose }: { onClose: () => void }) => {
  const products = useSelector((state: RootState) => state.cart.products);
  const dispatch = useDispatch();
  const cinemaAttendance = isCinemaCart(products);

  const solanaWalletAddress = useSelector(selectWalletAddress);
  const [open, setOpen] = useState(false);
  const [staleBuild, setStaleBuild] = useState(false);
  const [step, setStep] = useState(STEP.METHOD);
  const {
    paymentChain,
    isEvm,
    walletAddress,
    chains,
    evmWalletAddress,
    evmWallets,
    evmAvailable,
    chainOptions,
    showPicker,
    scanAvailable,
    paymentMode,
    setPaymentMode,
    paymentMethod,
    setPaymentMethod,
    availablePaymentMethods,
    paymentFlow,
    solanaPaymentFlow,
    changeChain,
    connectEvm,
  } = useCartPaymentChain({
    products,
    solanaWalletAddress,
    setStep,
    setOpen,
  });
  const {
    loading,
    error,
    eligibilityStatus,
    txSignature,
    completedOrder,
    orderRecordFailed,
    recordingOrder,
  } = paymentFlow;
  const catalogCurrency = "USDC";
  const {
    customer,
    setCustomer,
    consentAccepted,
    setConsentAccepted,
    detectedCountry,
    countryEligible,
    locationsFailed,
    provinces,
    cities,
    invalidFields,
    missingFields,
    setAttemptedPay,
    validateForm,
  } = useDeliveryForm({
    step,
    detailsStep: STEP.DETAILS,
    open,
    cinemaAttendance,
    foodOrder: !cinemaAttendance && isFoodCart(products),
  });
  // Ticket codes are never sent again after this dialog closes, so the
  // success screen can't be dismissed until they've been downloaded once.
  const [ticketsDownloaded, setTicketsDownloaded] = useState(false);
  // The tickets PDF couldn't be built (often a stale build). The codes are
  // also in the confirmation email and can be typed in at the door, so the
  // buyer mustn't be held on this dialog by a download that can't succeed.
  const [ticketPdfFailed, setTicketPdfFailed] = useState(false);

  const { handleClose, drawerRef, confirmingReset, setConfirmingReset } =
    useCheckoutSteps({
      open,
      setOpen,
      step,
      setStep,
      loading,
      recordingOrder,
      completedOrder,
      ticketsDownloaded,
      setTicketsDownloaded,
      ticketPdfFailed,
      setTicketPdfFailed,
      setConsentAccepted,
      paymentFlow,
      solanaPaymentFlow,
      onClose,
    });
  const { handleNext, handlePayment, handleCheckoutClick } = useCartActions({
    products,
    chains,
    paymentChain,
    paymentFlow,
    solanaPaymentFlow,
    walletAddress,
    paymentMode,
    availablePaymentMethods,
    isEvm,
    evmAvailable,
    scanAvailable,
    customer,
    detectedCountry,
    paymentMethod,
    validateForm,
    setAttemptedPay,
    missingFields,
    setStep,
    setOpen,
    setStaleBuild,
  });
  const { hasProducts, handleDownloadTickets, handleDownloadReceipt } =
    useCartPdf({
      completedOrder,
      setTicketsDownloaded,
      setTicketPdfFailed,
    });

  // ─── Render ───────────────────────────────────────────────────────────────
  const isEmpty = products.length === 0;

  // Based on the tickets returned, so we never offer an empty download.
  const hasTickets = (completedOrder?.tickets?.length || 0) > 0;
  // Only tickets are downloaded here; receipts are emailed.
  const mustDownloadFirst =
    hasTickets && !ticketsDownloaded && !ticketPdfFailed;

  return createPortal(
    <CartContents
      catalogCurrency={catalogCurrency}
      drawerRef={drawerRef}
      isEmpty={isEmpty}
      onClose={onClose}
      dispatch={dispatch}
      handleCheckoutClick={handleCheckoutClick}
      confirmingReset={confirmingReset}
      setConfirmingReset={setConfirmingReset}
      open={open}
      staleBuild={staleBuild}
      step={step}
      STEP={STEP}
      products={products}
      paymentFlow={paymentFlow}
      loading={loading}
      error={error}
      eligibilityStatus={eligibilityStatus}
      txSignature={txSignature}
      completedOrder={completedOrder}
      orderRecordFailed={orderRecordFailed}
      recordingOrder={recordingOrder}
      mustDownloadFirst={mustDownloadFirst}
      hasTickets={hasTickets}
      hasProducts={!!hasProducts}
      ticketPdfFailed={ticketPdfFailed}
      handleDownloadTickets={handleDownloadTickets}
      handleDownloadReceipt={handleDownloadReceipt}
      customer={customer}
      walletAddress={walletAddress}
      showPicker={showPicker}
      chainOptions={chainOptions}
      paymentChain={paymentChain}
      changeChain={changeChain}
      isEvm={isEvm}
      chains={chains}
      evmWallets={evmWallets}
      evmWalletAddress={evmWalletAddress}
      connectEvm={connectEvm}
      availablePaymentMethods={availablePaymentMethods}
      paymentMethod={paymentMethod}
      setPaymentMethod={setPaymentMethod}
      handleClose={handleClose}
      handleNext={handleNext}
      scanAvailable={scanAvailable}
      paymentMode={paymentMode}
      setPaymentMode={setPaymentMode}
      cinemaAttendance={cinemaAttendance}
      setCustomer={setCustomer}
      countryEligible={countryEligible}
      locationsFailed={locationsFailed}
      provinces={provinces}
      cities={cities}
      consentAccepted={consentAccepted}
      setConsentAccepted={setConsentAccepted}
      setStep={setStep}
      setStepMethod={() => setStep(STEP.METHOD)}
      handlePayment={handlePayment}
      invalidFields={invalidFields}
    />,
    document.body,
  );
};

export default Cart;
