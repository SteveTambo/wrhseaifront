import React, { useState } from "react";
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
import { createStorePublicationFeeIntent } from "../../api/storeProfileApi";
import useIntentPayment from "../../hooks/useIntentPayment";
import { buildReceiptPdf } from "../../lib/orderPdf";
import { savePdf } from "../../lib/savePdf";
import "../Cart/Cart.scss";

const PUBLICATION_FEE_USDC = 15;
const USDC_TO_HBX_RATE = Number(import.meta.env.VITE_USDC_TO_HBX_RATE);

const StorePublicationPaymentDialog = ({ open, onClose, onPaid }) => {
  const paymentFlow = useIntentPayment();
  const [step, setStep] = useState("METHOD");
  const [paymentMethod, setPaymentMethod] = useState("USDC");
  const [error, setError] = useState(null);
  const [receipt, setReceipt] = useState(null);
  const [idempotencyKey, setIdempotencyKey] = useState(null);

  const close = () => {
    if (paymentFlow.loading) return;
    setStep("METHOD");
    setError(null);
    setReceipt(null);
    setIdempotencyKey(null);
    setPaymentMethod("USDC");
    onClose();
  };

  const pay = async () => {
    setError(null);
    try {
      const key = idempotencyKey || crypto.randomUUID();
      setIdempotencyKey(key);
      const intent = await createStorePublicationFeeIntent(key);
      const result = await paymentFlow.payIntent({
        intentId: intent.intentId,
        walletAddress: localStorage.getItem("walletAddress"),
        paymentMethod,
      });
      if (!result?.success) return;

      const customer = { name: "WRHSE merchant", email: "" };
      const completedReceipt = {
        orderId: intent.intentId,
        date: new Date(),
        paymentMethod,
        txSignature: result.signature,
        walletAddress: localStorage.getItem("walletAddress"),
        customer,
        items: [{ quantity: 1, title: "Public store application fee", unitPriceUsdc: 15 }],
        totals: { subtotal: 15, vat: 0, fee: 0, total: 15 },
      };
      setReceipt(completedReceipt);
      await onPaid({ intentId: intent.intentId, txSignature: result.signature });
      setStep("SUCCESS");
    } catch (paymentError) {
      setError(paymentError?.response?.data?.message || "Could not start the payment. Please try again.");
    }
  };

  const downloadReceipt = async () => {
    if (!receipt) return;
    try {
      const pdf = await buildReceiptPdf(receipt);
      await savePdf(pdf.doc, pdf.filename);
    } catch {
      setError("Could not create the receipt. Please try again.");
    }
  };

  return (
    <Dialog
      open={open}
      onClose={close}
      PaperProps={{ className: "paymentDialogPaper" }}
      aria-labelledby="public-store-payment-title"
    >
      {step === "METHOD" && (
        <>
          <div className="paymentDialogHeader">
            <Typography variant="h6" className="paymentDialogTitle">
              WRHSE Payment Checkout
            </Typography>
            <button type="button" className="paymentDialogClose" onClick={close} aria-label="Close">
              <CloseIcon fontSize="small" />
            </button>
          </div>
          <DialogContent className="paymentDialogContent" sx={{ pt: 0 }}>
            <Box className="walletStatusRow">
              <span className="walletStatusLabel">Application</span>
              <span className="walletStatusValue">Public store listing</span>
            </Box>
            {(error || paymentFlow.error) && <Alert severity="error" sx={{ mb: 2 }}>{error || paymentFlow.error}</Alert>}
            <Box className="orderSummaryCard">
              <div className="summaryRow">
                <span>Public store application</span>
                <span>15.00 USDC</span>
              </div>
              <div className="summaryRow summaryTotal">
                <span>Total to pay</span>
                <span>
                  {paymentMethod === "HBX" && USDC_TO_HBX_RATE > 0
                    ? `${(PUBLICATION_FEE_USDC * USDC_TO_HBX_RATE).toFixed(6)} HBX`
                    : "15.00 USDC"}
                </span>
              </div>
              {paymentMethod === "HBX" && USDC_TO_HBX_RATE > 0 && (
                <div className="summaryNote">USDC equivalent: 15.00 USDC</div>
              )}
            </Box>
            <FormControl fullWidth margin="dense" className="modernField">
              <InputLabel id="publication-payment-method-label">Pay with</InputLabel>
              <Select
                labelId="publication-payment-method-label"
                label="Pay with"
                value={paymentMethod}
                onChange={(event) => setPaymentMethod(event.target.value)}
              >
                <MenuItem value="USDC">USDC</MenuItem>
                {USDC_TO_HBX_RATE > 0 && <MenuItem value="HBX">$HBX</MenuItem>}
              </Select>
            </FormControl>
            <Typography variant="body2" color="text.secondary">
              Your payment is sent to WRHSE and your store is submitted for public review after the transaction is verified.
            </Typography>
          </DialogContent>
          <DialogActions className="paymentDialogActions">
            <Button className="paymentCancelBtn" onClick={close}>Cancel</Button>
            <Button className="paymentDoneBtn" onClick={pay} disabled={paymentFlow.loading}>
              {paymentFlow.loading ? (
                <CircularProgress size={16} color="inherit" />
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
            <button type="button" className="paymentDialogClose" onClick={close} aria-label="Close">
              <CloseIcon fontSize="small" />
            </button>
          </div>
          <DialogContent className="paymentDialogContent" sx={{ pt: 0 }}>
            <Box display="flex" flexDirection="column" alignItems="center" textAlign="center" py={1} gap={1.5}>
              <CheckCircleOutlineIcon sx={{ fontSize: 56, color: "success.main" }} />
              <Typography variant="h5" fontWeight={700}>Payment Successful!</Typography>
              <Typography variant="body1" color="text.secondary">
                Your {paymentMethod === "HBX" && USDC_TO_HBX_RATE > 0
                  ? `${(PUBLICATION_FEE_USDC * USDC_TO_HBX_RATE).toFixed(6)} HBX`
                  : "15 USDC"} application fee was confirmed. A receipt has been sent to your account email.
              </Typography>
              {receipt?.txSignature && (
                <Typography variant="caption" color="text.disabled">
                  Tx: <Link href={`https://solscan.io/tx/${receipt.txSignature}`} target="_blank" rel="noopener noreferrer" underline="hover">{receipt.txSignature.slice(0, 16)}…</Link>
                </Typography>
              )}
            </Box>
          </DialogContent>
          <DialogActions className="paymentDialogActions paymentSuccessActions">
            <Button className="paymentDoneBtn" onClick={downloadReceipt}>Download receipt copy</Button>
            <Button className="paymentCancelBtn" onClick={close}>Done</Button>
          </DialogActions>
        </>
      )}
    </Dialog>
  );
};

export default StorePublicationPaymentDialog;
