import React, { useEffect, useRef, useState } from "react";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  Typography,
} from "@mui/material";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import CloseIcon from "@mui/icons-material/Close";
import { useSelector } from "react-redux";
import { createAdvertisingFeeIntent } from "../../../api/advertisingApi";
import { selectWalletAddress } from "../../../redux/walletSlice";
import type { RootState } from "../../../redux/store";
import { apiErrorMessage } from "../../../lib/apiErrorMessage";
import CartScanStep from "../../../components/Cart/CartScanStep";
import PaymentModeChoice from "../../../components/Cart/PaymentModeChoice";
import useFeeScan from "../../../hooks/useFeeScan";
import useIntentPayment from "../../../hooks/useIntentPayment";
import useBackButton from "../../../hooks/useBackButton";
import { readPendingPayment } from "../../../lib/pendingPayment";
import {
  clearPaidPublicationFee,
  readPaidPublicationFee,
  savePaidPublicationFee,
} from "../../../lib/paidPublicationFee";
import { formatUsdc } from "../../../lib/money";
import { monthLabel } from "../../../lib/adMonths";
import "../../../components/Cart/Cart.scss";

type PaidPublicationFee =
  import("../../../lib/paidPublicationFee").PaidPublicationFee;

/** A paid fee; the signature is absent when the API reported it already paid. */
interface HeldFee {
  intentId: string;
  txSignature?: string;
}

interface AdvertisingPaymentDialogProps {
  open: boolean;
  submission: { id: string; month: string } | null;
  /** `submitted` is true once the paid submission went through. */
  onClose: (submitted: boolean) => void;
  onPaid: (fee: HeldFee) => Promise<unknown> | unknown;
}

// Per month. Must match wrhseapi's ADVERTISING_FEE_USDC.
export const ADVERTISING_FEE_USDC = 5;

// Pays the 5 USDC for one draft submission and then submits it. The payment
// is also completed server-side from IVANA's settlement feed, so closing the
// tab after paying never loses it; this dialog just finishes it sooner. A
// payment that landed but was not yet submitted waits here (and in session
// storage) with a retry, so the merchant is never asked to pay twice.
export default function AdvertisingPaymentDialog({
  open,
  submission,
  onClose,
  onPaid,
}: AdvertisingPaymentDialogProps) {
  const userId = useSelector((state: RootState) => state.auth?.user?.id);
  const owner = `advertising:${userId ?? ""}:${submission?.id ?? ""}`;
  const paymentFlow = useIntentPayment({ owner });
  const walletAddress = useSelector(selectWalletAddress);
  const [paymentMode, setPaymentMode] = useState("wallet");
  const [step, setStep] = useState("PAY");
  const [error, setError] = useState<string | null>(null);
  const [idempotencyKey, setIdempotencyKey] = useState<string | null>(null);
  const [processing, setProcessing] = useState<
    "preparing" | "wallet" | "verifying" | null
  >(null);
  const [paidFee, setPaidFee] = useState<HeldFee | null>(null);
  const scanFlow = useFeeScan({
    owner,
    open,
    checkBeforePaying: paymentFlow.checkBeforePaying,
    onPaid: (fee: PaidPublicationFee) => {
      holdPaidFee(fee);
      setProcessing("verifying");
      void finish(fee)
        .catch((caught) =>
          setError(
            apiErrorMessage(
              caught,
              "Payment confirmed, but the submission did not finish. Retry below; you will not be asked to pay again.",
            ),
          ),
        )
        .finally(() => setProcessing(null));
    },
  });
  const busy = paymentFlow.loading || scanFlow.loading || Boolean(processing);

  const holdPaidFee = (fee: PaidPublicationFee) => {
    savePaidPublicationFee(fee, owner);
    setPaidFee(fee);
    setError(null);
    setStep("SAVE_PENDING");
  };

  // The API keeps one active fee intent per draft. A wallet attempt cancelled
  // after its transaction was built leaves an intent that no phone can build
  // again, so the next intent must replace it by name. An attempt that may have
  // been signed (a saved pending payment) is never given up.
  const abandonedRef = useRef<string | null>(null);
  const abandon = (intentId: string | null) => {
    if (!intentId || readPendingPayment("intent", owner)) return;
    abandonedRef.current = intentId;
    setIdempotencyKey(null);
  };
  const newIntent = async (key: string) => {
    const intent = await createAdvertisingFeeIntent(
      submission!.id,
      key,
      abandonedRef.current,
    );
    abandonedRef.current = null;
    return intent;
  };
  // The fee was already paid and only needs applying; there is no signature to
  // show, and nothing more to pay.
  const holdAlreadyPaid = (intentId: string) => {
    setPaidFee({ intentId });
    setError(null);
    setStep("SAVE_PENDING");
  };

  const ownerRef = useRef(owner);
  useEffect(() => {
    const switched = ownerRef.current !== owner;
    ownerRef.current = owner;
    if (switched) {
      setStep("PAY");
      setError(null);
      setIdempotencyKey(null);
      setPaidFee(null);
    }
    if (!open || !submission || (paidFee && !switched)) return;
    const stored = readPaidPublicationFee(owner);
    if (stored) holdPaidFee(stored);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, owner]);

  useEffect(() => {
    if (paymentFlow.staleIntent) setIdempotencyKey(null);
  }, [paymentFlow.staleIntent]);
  useEffect(() => {
    if (paymentFlow.recovered) holdPaidFee(paymentFlow.recovered);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paymentFlow.recovered]);
  useEffect(() => {
    setIdempotencyKey(null);
  }, [walletAddress]);

  const close = () => {
    if (
      processing ||
      paymentFlow.loading ||
      (scanFlow.loading && !scanFlow.scan)
    )
      return;
    scanFlow.cancelScan();
    if (step !== "SAVE_PENDING") {
      setStep("PAY");
      setError(null);
      setIdempotencyKey(null);
      setPaidFee(null);
    }
    onClose(step === "SUCCESS");
  };
  useBackButton(open, close);

  const finish = async (fee: HeldFee) => {
    await onPaid(fee);
    clearPaidPublicationFee(owner);
    setStep("SUCCESS");
  };

  const pay = async () => {
    if (busy) return;
    setError(null);
    if (paymentMode === "scan" || scanFlow.hasPendingScan()) {
      await scanFlow.pay(async () => {
        const key = idempotencyKey || crypto.randomUUID();
        setIdempotencyKey(key);
        const intent = await newIntent(key);
        if (intent.alreadyPaid) {
          holdAlreadyPaid(intent.intentId);
          return null;
        }
        return intent;
      }, "USDC");
      return;
    }
    setProcessing("preparing");
    let signature: string | null = null;
    let intentId: string | null = null;
    try {
      const key = idempotencyKey || crypto.randomUUID();
      setIdempotencyKey(key);
      const intent = await newIntent(key);
      if (intent.alreadyPaid) {
        holdAlreadyPaid(intent.intentId);
        return;
      }
      intentId = intent.intentId;
      setProcessing("wallet");
      const result = await paymentFlow.payIntent({
        intentId,
        walletAddress,
        paymentMethod: "USDC",
      });
      if (!result || !result.success) {
        abandon(intentId);
        return;
      }
      signature = result.signature;
      savePaidPublicationFee({ intentId, txSignature: signature }, owner);
      setProcessing("verifying");
      await finish({ intentId, txSignature: signature });
    } catch (caught) {
      if (signature && intentId) {
        setPaidFee({ intentId, txSignature: signature });
        setError(
          apiErrorMessage(
            caught,
            "Payment confirmed, but the submission did not finish. Retry below; you will not be asked to pay again.",
          ),
        );
        setStep("SAVE_PENDING");
      } else {
        abandon(intentId);
        setError(
          apiErrorMessage(
            caught,
            "Could not start the payment. Please try again.",
          ),
        );
      }
    } finally {
      setProcessing(null);
    }
  };

  const retry = async () => {
    if (!paidFee || busy) return;
    setError(null);
    setProcessing("verifying");
    try {
      await finish(paidFee);
    } catch (caught) {
      setError(
        apiErrorMessage(
          caught,
          "Payment confirmed. The submission still did not finish; contact support with this transaction signature.",
        ),
      );
    } finally {
      setProcessing(null);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={close}
      PaperProps={{ className: "paymentDialogPaper" }}
      aria-labelledby="ad-payment-title"
    >
      {step === "PAY" && scanFlow.scan && (
        <CartScanStep
          titleId="ad-payment-title"
          scan={scanFlow.scan}
          waiting={scanFlow.scanWaiting}
          loading={scanFlow.loading}
          error={scanFlow.error || error}
          onClose={close}
          onRecheck={scanFlow.resumeScan}
          onNewCode={async () => {
            if (!scanFlow.scan) return;
            const released = scanFlow.scan.intentId;
            if (!(await scanFlow.newCode())) return;
            const key = crypto.randomUUID();
            setIdempotencyKey(key);
            // The old code is past its finality check, so it is safe to replace.
            abandonedRef.current = released;
            await scanFlow.pay(async () => {
              const intent = await newIntent(key);
              if (intent.alreadyPaid) {
                holdAlreadyPaid(intent.intentId);
                return null;
              }
              return intent;
            }, "USDC");
          }}
          confirmationText="Keep this tab open. Your submission confirmation appears here."
        />
      )}
      {step === "PAY" && !scanFlow.scan && (
        <>
          <div className="paymentDialogHeader">
            <Typography
              variant="h6"
              className="paymentDialogTitle"
              id="ad-payment-title"
            >
              WRHSE Payment Checkout
            </Typography>
            <button
              type="button"
              className="paymentDialogClose"
              onClick={close}
              aria-label="Close"
            >
              <CloseIcon fontSize="small" />
            </button>
          </div>
          <DialogContent className="paymentDialogContent" sx={{ pt: 0 }}>
            <Box className="walletStatusRow">
              <span className="walletStatusLabel">Advertising</span>
              <span className="walletStatusValue">
                {submission ? monthLabel(submission.month) : ""}
              </span>
            </Box>
            <PaymentModeChoice
              name="advertising-payment-mode"
              value={paymentMode}
              onChange={setPaymentMode}
              disabled={busy}
            />
            {(error || paymentFlow.error || scanFlow.error) && (
              <Alert severity="error" sx={{ mb: 2 }}>
                {error || paymentFlow.error || scanFlow.error}
              </Alert>
            )}
            {paymentMode === "wallet" && !walletAddress && (
              <Alert severity="info" sx={{ mb: 2 }}>
                Connect your Solana wallet first, then pay.
              </Alert>
            )}
            {busy && (
              <Box
                className="paymentProcessing"
                role="status"
                aria-live="polite"
              >
                <CircularProgress size={28} thickness={4} />
                <Box>
                  <Typography className="paymentProcessingTitle">
                    {processing === "wallet"
                      ? "Approve in your wallet"
                      : processing === "verifying"
                        ? "Verifying payment"
                        : "Preparing payment"}
                  </Typography>
                  <Typography className="paymentProcessingText">
                    {processing === "wallet"
                      ? "Confirm the transaction to continue."
                      : "Please keep this window open."}
                  </Typography>
                </Box>
              </Box>
            )}
            <Box className="orderSummaryCard">
              <div className="summaryRow">
                <span>Monthly submission, up to 3 photos</span>
                <span>{formatUsdc(ADVERTISING_FEE_USDC)} USDC</span>
              </div>
              <div className="summaryRow summaryTotal">
                <span>Total to pay</span>
                <span>{formatUsdc(ADVERTISING_FEE_USDC)} USDC</span>
              </div>
              <div className="summaryNote">
                Your wallet's network fee is shown separately when you approve.
              </div>
            </Box>
            <Typography variant="body2" color="text.secondary">
              Selection is subject to review. Rejected submissions are
              non-refundable.
            </Typography>
          </DialogContent>
          <DialogActions className="paymentDialogActions">
            <Button
              className="paymentCancelBtn"
              onClick={close}
              disabled={busy}
            >
              Cancel
            </Button>
            <Button
              className="paymentDoneBtn"
              onClick={pay}
              disabled={busy || (paymentMode === "wallet" && !walletAddress)}
            >
              {busy ? (
                <CircularProgress size={16} color="inherit" />
              ) : paymentMode === "scan" ? (
                "Scan to pay"
              ) : (
                `Pay ${formatUsdc(ADVERTISING_FEE_USDC)} USDC`
              )}
            </Button>
          </DialogActions>
        </>
      )}

      {step === "SAVE_PENDING" && (
        <>
          <div className="paymentDialogHeader paymentDialogHeader--minimal">
            <Typography variant="h6" className="paymentDialogTitle">
              Payment confirmed
            </Typography>
          </div>
          <DialogContent className="paymentDialogContent">
            <Alert severity="warning" sx={{ mb: 2 }}>
              Your payment is confirmed, but the submission did not finish.
              Retry below; you will not be asked to pay again.
              {paidFee?.txSignature && <> Transaction: {paidFee.txSignature}</>}
            </Alert>
            {error && <Alert severity="error">{error}</Alert>}
          </DialogContent>
          <DialogActions className="paymentDialogActions">
            <Button onClick={retry} disabled={busy}>
              {busy ? <CircularProgress size={16} /> : "Finish submission"}
            </Button>
            <Button
              className="paymentCancelBtn"
              onClick={close}
              disabled={busy}
            >
              Close
            </Button>
          </DialogActions>
        </>
      )}

      {step === "SUCCESS" && (
        <>
          <div className="paymentDialogHeader paymentDialogHeader--minimal">
            <button
              type="button"
              className="paymentDialogClose"
              onClick={close}
              aria-label="Close"
            >
              <CloseIcon fontSize="small" />
            </button>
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
                Submitted for review
              </Typography>
              <Typography variant="body1" color="text.secondary">
                Your {formatUsdc(ADVERTISING_FEE_USDC)} USDC payment was
                confirmed. We will review your photos before{" "}
                {submission ? monthLabel(submission.month) : "the month"}{" "}
                begins.
              </Typography>
            </Box>
          </DialogContent>
          <DialogActions className="paymentDialogActions paymentSuccessActions">
            <Button className="paymentCancelBtn" onClick={close}>
              Done
            </Button>
          </DialogActions>
        </>
      )}
    </Dialog>
  );
}
