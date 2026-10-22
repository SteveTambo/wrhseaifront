import { useCallback, useEffect, useRef, useState } from "react";
import useBackButton from "../../hooks/useBackButton";
import useFocusTrap from "../../hooks/useFocusTrap";

/** @param {{ open: boolean, setOpen: (open: boolean) => void, step: string, setStep: (step: string) => void, loading: boolean, recordingOrder: boolean, completedOrder: import("../../hooks/payment/types").CompletedOrder|import("../../hooks/useEvmPaymentFlow").Completed|null, ticketsDownloaded: boolean, setTicketsDownloaded: (value: boolean) => void, ticketPdfFailed: boolean, setTicketPdfFailed: (value: boolean) => void, setConsentAccepted: (accepted: boolean) => void, paymentFlow: { reset: () => void }, solanaPaymentFlow: { cancelScan: () => void }, onClose: () => void }} options */
export default function useCheckoutSteps({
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
}: {
  open: boolean;
  setOpen: (open: boolean) => void;
  step: string;
  setStep: (step: string) => void;
  loading: boolean;
  recordingOrder: boolean;
  completedOrder:
    | import("../../hooks/payment/types").CompletedOrder
    | import("../../hooks/useEvmPaymentFlow").Completed
    | null;
  ticketsDownloaded: boolean;
  setTicketsDownloaded: (value: boolean) => void;
  ticketPdfFailed: boolean;
  setTicketPdfFailed: (value: boolean) => void;
  setConsentAccepted: (accepted: boolean) => void;
  paymentFlow: { reset: () => void };
  solanaPaymentFlow: { cancelScan: () => void };
  onClose: () => void;
}) {
  // The reset runs once the drawer's close animation ends; reopening or unmounting first
  // must cancel it, or it would wipe a checkout that has since begun again.
  const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cancelReset = useCallback(() => {
    if (resetTimerRef.current !== null) clearTimeout(resetTimerRef.current);
    resetTimerRef.current = null;
  }, []);
  useEffect(() => {
    if (open) cancelReset();
  }, [open, cancelReset]);
  useEffect(() => cancelReset, [cancelReset]);

  const handleClose = useCallback(() => {
    if (loading && step !== "SCAN") return;
    if (recordingOrder) return;
    if (
      (completedOrder?.tickets?.length || 0) > 0 &&
      !ticketsDownloaded &&
      !ticketPdfFailed
    )
      return;
    if (step === "SCAN") solanaPaymentFlow.cancelScan();
    setOpen(false);
    cancelReset();
    resetTimerRef.current = setTimeout(() => {
      resetTimerRef.current = null;
      setStep("METHOD");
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
    setTicketsDownloaded,
    ticketPdfFailed,
    setTicketPdfFailed,
    setConsentAccepted,
    paymentFlow,
    solanaPaymentFlow,
    setOpen,
    setStep,
    cancelReset,
  ]);
  useBackButton(open, handleClose);

  const drawerRef = useRef<HTMLDivElement | null>(null);
  const [confirmingReset, setConfirmingReset] = useState(false);
  const drawerOwnsKeyboard = !open && !confirmingReset;
  useFocusTrap(drawerRef, drawerOwnsKeyboard);
  useEffect(() => {
    if (!drawerOwnsKeyboard) return undefined;
    /** @param {KeyboardEvent} event */
    const onKeyDown = (event: KeyboardEvent) => {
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

  return {
    handleClose,
    drawerRef,
    confirmingReset,
    setConfirmingReset,
    drawerOwnsKeyboard,
  };
}
