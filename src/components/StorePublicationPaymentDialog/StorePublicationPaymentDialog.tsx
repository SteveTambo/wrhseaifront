import { config } from "../../config";
import React, { useEffect, useRef, useState } from "react";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  FormControl,
  InputLabel,
  Link,
  MenuItem,
  Select,
  Typography,
} from "@mui/material";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import CloseIcon from "@mui/icons-material/Close";
import { useSelector } from "react-redux";
import { createStorePublicationFeeIntent } from "../../api/storeProfileApi";
import { selectWalletAddress } from "../../redux/walletSlice";
import type { RootState } from "../../redux/store";
import { apiErrorMessage } from "../../lib/apiErrorMessage";
import CartScanStep from "../Cart/CartScanStep";
import PaymentModeChoice from "../Cart/PaymentModeChoice";
import useFeeScan from "../../hooks/useFeeScan";
import useIntentPayment from "../../hooks/useIntentPayment";
import useBackButton from "../../hooks/useBackButton";
import { readPendingPayment } from "../../lib/pendingPayment";
import {
  clearPaidPublicationFee,
  publicationFeeOwner,
  readPaidPublicationFee,
  savePaidPublicationFee,
} from "../../lib/paidPublicationFee";
import { useOptionalStoreSession } from "../../pages/StoreSetup/StoreSessionContext";
import { buildReceiptPdf } from "../../lib/orderPdf";
import { savePdf } from "../../lib/savePdf";
import { buildSolscanTxUrl } from "../../lib/solanaCluster";
import { formatHbx, formatUsdc } from "../../lib/money";
import "../Cart/Cart.scss";

// Per year. Must match wrhseapi's PUBLIC_STORE_APPLICATION_FEE_USDC.
export const PUBLICATION_FEE_USDC = 150;
const USDC_TO_HBX_RATE = Number(config.usdcToHbxRate);

type PaidPublicationFee =
  import("../../lib/paidPublicationFee").PaidPublicationFee;

/** A fee that was paid; the signature is absent when the API reported it already paid. */
interface HeldFee {
  intentId: string | null;
  txSignature?: string;
}

interface PublicationReceipt {
  orderId: string | null;
  date: Date;
  paymentMethod: string;
  txSignature?: string;
  walletAddress: string | null;
  customer: { name: string; email: string };
  items: { quantity: number; title: string; unitPriceUsdc: number }[];
  totals: { subtotal: number; vat: number; fee: number; total: number };
}

type ProcessingStep = "preparing" | "wallet" | "verifying";

interface StorePublicationPaymentDialogProps {
  open: boolean;
  onClose: () => void;
  onPaid: (fee: HeldFee) => Promise<unknown> | unknown;
  renewal?: boolean;
}

// `renewal` is a store that has been approved before paying for another
// year: it is listed as soon as the payment verifies, with no review.
const StorePublicationPaymentDialog = ({
  open,
  onClose,
  onPaid,
  renewal = false,
}: StorePublicationPaymentDialogProps) => {
  // The saved payment belongs to this merchant and store; another account in
  // the same tab must not be handed it.
  const userId = useSelector((state: RootState) => state.auth?.user?.id);
  const tenantSlug = useOptionalStoreSession()?.tenantSlug;
  const owner = publicationFeeOwner(userId, tenantSlug);
  const paymentFlow = useIntentPayment({ owner });
  const walletAddress = useSelector(selectWalletAddress);
  const [paymentMode, setPaymentMode] = useState("wallet");
  const [step, setStep] = useState("METHOD");
  const [paymentMethod, setPaymentMethod] = useState<"HBX" | "USDC">("USDC");
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<PublicationReceipt | null>(null);
  const [idempotencyKey, setIdempotencyKey] = useState<string | null>(null);
  const [processingStep, setProcessingStep] = useState<ProcessingStep | null>(
    null,
  );
  const [downloadingReceipt, setDownloadingReceipt] = useState(false);
  const [paidFee, setPaidFee] = useState<HeldFee | null>(null);

  const scanFlow = useFeeScan({
    owner,
    open,
    checkBeforePaying: paymentFlow.checkBeforePaying,
    onPaid: (fee, payment, scan) => {
      holdPaidFee(fee);
      setPaymentMethod(scan.paymentMethod);
      setReceipt({
        orderId: scan.intentId,
        date: new Date(),
        paymentMethod: scan.paymentMethod,
        txSignature: fee.txSignature,
        walletAddress: payment.walletAddress,
        customer: { name: "WRHSE merchant", email: "" },
        items: [
          {
            quantity: 1,
            title: "Public store annual fee",
            unitPriceUsdc: PUBLICATION_FEE_USDC,
          },
        ],
        totals: {
          subtotal: PUBLICATION_FEE_USDC,
          vat: 0,
          fee: scan.totalUsdc - PUBLICATION_FEE_USDC,
          total: scan.totalUsdc,
        },
      });
      setProcessingStep("verifying");
      void Promise.resolve()
        .then(() => onPaid(fee))
        .then(() => {
          clearPaidPublicationFee(owner);
          setStep("SUCCESS");
        })
        .catch((caught) =>
          setError(
            apiErrorMessage(
              caught,
              "Payment confirmed, but the store update did not finish. Retry below without paying again.",
            ),
          ),
        )
        .finally(() => setProcessingStep(null));
    },
  });
  const isProcessing =
    paymentFlow.loading || scanFlow.loading || Boolean(processingStep);

  // A fee that was paid on chain but not yet applied to the store waits here,
  // and in session storage across a reload, until the store update succeeds.
  // Showing the retry instead of the pay button is what stops a second payment.
  const holdPaidFee = (fee: PaidPublicationFee) => {
    savePaidPublicationFee(fee, owner);
    setPaidFee(fee);
    setError(null);
    setStep("SAVE_PENDING");
  };

  // The API keeps one active fee intent per store. A wallet attempt cancelled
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
    const intent = await createStorePublicationFeeIntent(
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

  // A reload, or reopening the dialog, after a payment the store never heard of.
  // When the account or store changes under an open dialog, what it holds
  // belongs to the previous one: drop it from view (the saved record stays for
  // its owner) and look for this owner's.
  const ownerRef = useRef(owner);
  useEffect(() => {
    const switched = ownerRef.current !== owner;
    ownerRef.current = owner;
    if (switched) {
      setStep("METHOD");
      setError(null);
      setReceipt(null);
      setIdempotencyKey(null);
      setPaidFee(null);
    }
    if (!open || (paidFee && !switched)) return;
    const stored = readPaidPublicationFee(owner);
    if (stored) holdPaidFee(stored);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, owner]);

  // The payment service refused to build the intent again after its first
  // build response was lost. A new key gets a new intent on the next Pay.
  useEffect(() => {
    if (paymentFlow.staleIntent) setIdempotencyKey(null);
  }, [paymentFlow.staleIntent]);

  // The payment landed but its verification response was lost, and a later
  // check found it completed: the hook can't apply it, so hand it over.
  useEffect(() => {
    if (paymentFlow.recovered) holdPaidFee(paymentFlow.recovered);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paymentFlow.recovered]);

  // An intent is built for one wallet and one currency. Another choice needs
  // a new intent, which a new idempotency key asks for.
  useEffect(() => {
    setIdempotencyKey(null);
  }, [walletAddress]);

  const close = () => {
    if (
      processingStep ||
      paymentFlow.loading ||
      (scanFlow.loading && !scanFlow.scan)
    )
      return;
    scanFlow.cancelScan();
    // Keep the paid transaction and retry action if the merchant closes the
    // dialog while the profile update is still pending. Reopening it resumes
    // the update instead of presenting another payment button.
    if (step !== "SAVE_PENDING") {
      setStep("METHOD");
      setError(null);
      setReceipt(null);
      setIdempotencyKey(null);
      setPaymentMethod("USDC");
      setProcessingStep(null);
      setDownloadingReceipt(false);
      setPaidFee(null);
    }
    onClose();
  };

  // Android back would otherwise navigate away mid-payment; close() ignores
  // it while processing.
  useBackButton(open, close);

  const pay = async () => {
    if (isProcessing) return;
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
      }, paymentMethod);
      return;
    }
    setProcessingStep("preparing");
    let paidSignature: string | null = null;
    let paidIntentId: string | null = null;
    try {
      const key = idempotencyKey || crypto.randomUUID();
      setIdempotencyKey(key);
      const intent = await newIntent(key);
      if (intent.alreadyPaid) {
        holdAlreadyPaid(intent.intentId);
        return;
      }
      paidIntentId = intent.intentId;
      setProcessingStep("wallet");
      const result = await paymentFlow.payIntent({
        intentId: intent.intentId,
        walletAddress,
        paymentMethod,
      });
      if (!result || !result.success) {
        abandon(paidIntentId);
        return;
      }
      paidSignature = result.signature;
      savePaidPublicationFee(
        { intentId: intent.intentId, txSignature: result.signature },
        owner,
      );

      setProcessingStep("verifying");
      const customer = { name: "WRHSE merchant", email: "" };
      const completedReceipt = {
        orderId: intent.intentId,
        date: new Date(),
        paymentMethod,
        txSignature: result.signature,
        walletAddress,
        customer,
        items: [
          {
            quantity: 1,
            title: "Public store annual fee",
            unitPriceUsdc: PUBLICATION_FEE_USDC,
          },
        ],
        totals: {
          subtotal: PUBLICATION_FEE_USDC,
          vat: 0,
          fee: 0,
          total: PUBLICATION_FEE_USDC,
        },
      };
      setReceipt(completedReceipt);
      await onPaid({
        intentId: intent.intentId,
        txSignature: result.signature,
      });
      clearPaidPublicationFee(owner);
      setStep("SUCCESS");
    } catch (paymentError) {
      // Once the wallet has paid, "try again" invites a second payment.
      if (paidSignature) {
        const fee = { intentId: paidIntentId, txSignature: paidSignature };
        setPaidFee(fee);
        setError(
          apiErrorMessage(
            paymentError,
            `Payment ${paidSignature} is confirmed but the store update failed. Retry the update without paying again.`,
          ),
        );
        setStep("SAVE_PENDING");
      } else {
        abandon(paidIntentId);
        setError(
          apiErrorMessage(
            paymentError,
            "Could not start the payment. Please try again.",
          ),
        );
      }
    } finally {
      setProcessingStep(null);
    }
  };

  const retryStoreUpdate = async () => {
    if (!paidFee || isProcessing) return;
    setError(null);
    setProcessingStep("verifying");
    try {
      await onPaid(paidFee);
      clearPaidPublicationFee(owner);
      setStep("SUCCESS");
    } catch (paymentError) {
      setError(
        apiErrorMessage(
          paymentError,
          `Payment ${paidFee.txSignature} is confirmed. The store update still failed; contact support with this transaction signature.`,
        ),
      );
    } finally {
      setProcessingStep(null);
    }
  };

  const downloadReceipt = async () => {
    if (!receipt || downloadingReceipt) return;
    setDownloadingReceipt(true);
    try {
      const pdf = await buildReceiptPdf(receipt);
      await savePdf(pdf.doc, pdf.filename);
    } catch {
      setError("Could not create the receipt. Please try again.");
    } finally {
      setDownloadingReceipt(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={close}
      PaperProps={{ className: "paymentDialogPaper" }}
      aria-labelledby="public-store-payment-title"
    >
      {step === "METHOD" && scanFlow.scan && (
        <CartScanStep
          titleId="public-store-payment-title"
          scan={scanFlow.scan}
          waiting={scanFlow.scanWaiting}
          loading={scanFlow.loading}
          error={scanFlow.error || error}
          onClose={close}
          onRecheck={scanFlow.resumeScan}
          onNewCode={async () => {
            if (!scanFlow.scan) return;
            const { intentId: released, paymentMethod: method } = scanFlow.scan;
            if (!(await scanFlow.newCode())) return;
            const key = crypto.randomUUID();
            setIdempotencyKey(key);
            setPaymentMethod(method);
            // The old code is past its finality check, so it is safe to replace.
            abandonedRef.current = released;
            await scanFlow.pay(async () => {
              const intent = await newIntent(key);
              if (intent.alreadyPaid) {
                holdAlreadyPaid(intent.intentId);
                return null;
              }
              return intent;
            }, method);
          }}
          confirmationText="Keep this tab open. Your public store payment confirmation appears here."
        />
      )}
      {step === "METHOD" && !scanFlow.scan && (
        <>
          <div className="paymentDialogHeader">
            <Typography
              variant="h6"
              className="paymentDialogTitle"
              id="public-store-payment-title"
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
              <span className="walletStatusLabel">
                {renewal ? "Renewal" : "Application"}
              </span>
              <span className="walletStatusValue">Public store listing</span>
            </Box>
            <PaymentModeChoice
              name="publication-payment-mode"
              value={paymentMode}
              onChange={setPaymentMode}
              disabled={isProcessing}
            />
            {(error || paymentFlow.error || scanFlow.error) && (
              <Alert severity="error" sx={{ mb: 2 }}>
                {error || paymentFlow.error || scanFlow.error}
              </Alert>
            )}
            {isProcessing && (
              <Box
                className="paymentProcessing"
                role="status"
                aria-live="polite"
              >
                <CircularProgress size={28} thickness={4} />
                <Box>
                  <Typography className="paymentProcessingTitle">
                    {processingStep === "wallet"
                      ? "Approve in your wallet"
                      : processingStep === "verifying"
                        ? "Verifying payment"
                        : "Preparing payment"}
                  </Typography>
                  <Typography className="paymentProcessingText">
                    {processingStep === "wallet"
                      ? "Confirm the transaction to continue."
                      : "Please keep this window open."}
                  </Typography>
                </Box>
              </Box>
            )}
            <Box className="orderSummaryCard">
              <div className="summaryRow">
                <span>One year on the marketplace</span>
                <span>{formatUsdc(PUBLICATION_FEE_USDC)} USDC</span>
              </div>
              <div className="summaryRow summaryTotal">
                <span>Total to pay</span>
                <span>
                  {paymentMethod === "HBX" && USDC_TO_HBX_RATE > 0
                    ? `${formatHbx(PUBLICATION_FEE_USDC * USDC_TO_HBX_RATE)} HBX`
                    : `${formatUsdc(PUBLICATION_FEE_USDC)} USDC`}
                </span>
              </div>
              {paymentMethod === "HBX" && USDC_TO_HBX_RATE > 0 && (
                <div className="summaryNote">
                  USDC equivalent: {formatUsdc(PUBLICATION_FEE_USDC)} USDC
                </div>
              )}
            </Box>
            <FormControl fullWidth margin="dense" className="modernField">
              <InputLabel id="publication-payment-method-label">
                Pay with
              </InputLabel>
              <Select
                labelId="publication-payment-method-label"
                label="Pay with"
                value={paymentMethod}
                onChange={(event) => {
                  setPaymentMethod(event.target.value);
                  setIdempotencyKey(null);
                }}
                disabled={isProcessing}
              >
                <MenuItem value="USDC">USDC</MenuItem>
                {USDC_TO_HBX_RATE > 0 && <MenuItem value="HBX">$HBX</MenuItem>}
              </Select>
            </FormControl>
            <Typography variant="body2" color="text.secondary">
              {renewal
                ? "Your payment is sent to WRHSE and covers your public listing for another year once the transaction is verified."
                : "Your payment is sent to WRHSE and covers one year of public listing. Your store is submitted for public review after the transaction is verified."}
            </Typography>
          </DialogContent>
          <DialogActions className="paymentDialogActions">
            <Button
              className="paymentCancelBtn"
              onClick={close}
              disabled={isProcessing}
            >
              Cancel
            </Button>
            <Button
              className="paymentDoneBtn"
              onClick={pay}
              disabled={isProcessing}
            >
              {isProcessing ? (
                <CircularProgress size={16} color="inherit" />
              ) : paymentMode === "scan" ? (
                "Scan to pay"
              ) : (
                `Pay with ${paymentMethod === "HBX" ? "$HBX" : "USDC"}`
              )}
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
                Payment Successful!
              </Typography>
              {/* Receipt download failures; payment errors show on METHOD. */}
              {error && (
                <Alert severity="error" sx={{ textAlign: "left" }}>
                  {error}
                </Alert>
              )}
              <Typography variant="body1" color="text.secondary">
                Your{" "}
                {paymentMethod === "HBX" && USDC_TO_HBX_RATE > 0
                  ? `${formatHbx(PUBLICATION_FEE_USDC * USDC_TO_HBX_RATE)} HBX`
                  : `${formatUsdc(PUBLICATION_FEE_USDC)} USDC`}{" "}
                annual fee was confirmed. A receipt has been sent to your
                account email.
              </Typography>
              {receipt?.txSignature && (
                <Typography variant="caption" color="text.disabled">
                  Tx:{" "}
                  <Link
                    href={buildSolscanTxUrl(receipt.txSignature)}
                    target="_blank"
                    rel="noopener noreferrer"
                    underline="hover"
                  >
                    {receipt.txSignature.slice(0, 16)}…
                  </Link>
                </Typography>
              )}
            </Box>
          </DialogContent>
          <DialogActions className="paymentDialogActions paymentSuccessActions">
            <Button
              className="paymentDoneBtn"
              onClick={downloadReceipt}
              disabled={downloadingReceipt}
            >
              {downloadingReceipt ? (
                <CircularProgress size={16} color="inherit" />
              ) : (
                "Download receipt copy"
              )}
            </Button>
            <Button className="paymentCancelBtn" onClick={close}>
              Done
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
              Your payment is confirmed, but the store update did not finish.
              Retry the update below; you will not be asked to pay again.
              {paidFee?.txSignature && <> Transaction: {paidFee.txSignature}</>}
            </Alert>
            {error && <Alert severity="error">{error}</Alert>}
          </DialogContent>
          <DialogActions className="paymentDialogActions">
            <Button onClick={retryStoreUpdate} disabled={isProcessing}>
              {isProcessing ? (
                <CircularProgress size={16} />
              ) : (
                "Retry store update"
              )}
            </Button>
            <Button
              className="paymentCancelBtn"
              onClick={close}
              disabled={isProcessing}
            >
              Close
            </Button>
          </DialogActions>
        </>
      )}
    </Dialog>
  );
};

export default StorePublicationPaymentDialog;
