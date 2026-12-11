import { useEffect, useState } from "react";
import { useSelector, useDispatch } from "react-redux";
import { selectWalletAddress } from "../../redux/walletSlice";
import type { RootState } from "../../redux/store";
import useCartPdf from "./useCartPdf";
import useCartPaymentChain from "./useCartPaymentChain";
import useDeliveryForm from "./useDeliveryForm";
import useCheckoutSteps from "./useCheckoutSteps";
import useCartActions from "./useCartActions";
import { STEP } from "./cartConstants";
import { isCinemaCart, isFoodCart, resetCart } from "../../redux/cartReducer";

export default function useCartCheckout(onClose: () => void) {
  const products = useSelector((state: RootState) => state.cart.products);
  const currentUser = useSelector((state: RootState) => state.auth.user);
  const dispatch = useDispatch();
  const cinemaAttendance = isCinemaCart(products);
  const solanaWalletAddress = useSelector(selectWalletAddress);
  const [open, setOpen] = useState(false);
  const [staleBuild, setStaleBuild] = useState(false);
  const [step, setStep] = useState(STEP.METHOD);
  const paymentState = useCartPaymentChain({
    products,
    solanaWalletAddress,
    setStep,
    setOpen,
  });
  const {
    paymentChain,
    isEvm,
    walletAddress,
    setEvmWalletAddress,
    chains,
    evmAvailable,
    scanAvailable,
    paymentMode,
    paymentMethod,
    availablePaymentMethods,
    paymentFlow,
    solanaPaymentFlow,
    evmPaymentFlow,
    arcReceipt,
    hasPendingArcScan,
  } = paymentState;
  const { loading, recordingOrder } = paymentFlow;
  const completedOrder = arcReceipt || paymentFlow.completedOrder;
  useEffect(() => {
    if (arcReceipt) dispatch(resetCart());
  }, [arcReceipt, dispatch]);
  const deliveryState = useDeliveryForm({
    step,
    detailsStep: STEP.DETAILS,
    open,
    cinemaAttendance,
    foodOrder: !cinemaAttendance && isFoodCart(products),
    consumerAccountId:
      currentUser?.accountMode === "CONSUMER" ? String(currentUser.id) : null,
  });
  const {
    customer,
    setConsentAccepted,
    detectedCountry,
    missingFields,
    setAttemptedPay,
    validateForm,
  } = deliveryState;
  const [ticketsDownloaded, setTicketsDownloaded] = useState(false);
  const [ticketPdfFailed, setTicketPdfFailed] = useState(false);
  const checkoutSteps = useCheckoutSteps({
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
  const cartActions = useCartActions({
    products,
    chains,
    paymentChain,
    paymentFlow,
    solanaPaymentFlow,
    walletAddress,
    setEvmWalletAddress,
    paymentMode,
    availablePaymentMethods,
    isEvm,
    evmAvailable,
    scanAvailable,
    hasPendingArcScan,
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
  const recoverPendingEvmPayment = async () => {
    if (await cartActions.handleNext())
      evmPaymentFlow.clearPendingPaymentPrompt();
  };
  const cartPdf = useCartPdf({
    completedOrder,
    setTicketsDownloaded,
    setTicketPdfFailed,
  });
  const isEmpty = products.length === 0;
  const hasTickets = (completedOrder?.tickets?.length || 0) > 0;
  const mustDownloadFirst =
    hasTickets && !ticketsDownloaded && !ticketPdfFailed;

  return {
    products,
    dispatch,
    cinemaAttendance,
    open,
    staleBuild,
    step,
    ...paymentState,
    ...paymentFlow,
    ...deliveryState,
    ...checkoutSteps,
    ...cartActions,
    ...cartPdf,
    pendingEvmPaymentActions: evmPaymentFlow.pendingPaymentActions,
    canCancelPendingEvmPayment: evmPaymentFlow.canCancelPendingPayment,
    cancelUnsentPendingEvmPayment: evmPaymentFlow.cancelUnsentPendingPayment,
    recoverPendingEvmPayment,
    completedOrder,
    txSignature: arcReceipt?.txSignature || paymentFlow.txSignature,
    hasProducts: Boolean(cartPdf.hasProducts),
    catalogCurrency: "USDC",
    ticketPdfFailed,
    isEmpty,
    hasTickets,
    mustDownloadFirst,
    setStep,
    setStepMethod: () => setStep(STEP.METHOD),
    STEP,
  };
}
