// @ts-nocheck
import React from "react";
import {
  DialogContent,
  DialogActions,
  Button,
  Typography,
  Box,
  Alert,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import { EVENT_STAGE_LABELS } from "../../lib/eventStage";
import { formatHbx, formatUsdc } from "../../lib/money";
import {
  netAmount,
  vatAmount,
  transactionFee,
  totalAmount,
  isConsignmentOrder,
  totalSupplierAmount,
  USDC_TO_HBX_RATE,
} from "../../lib/orderTotals";

export default function CartMethodStep({
  walletAddress,
  products,
  checkoutQuote,
  availablePaymentMethods,
  paymentMethod,
  setPaymentMethod,
  error,
  handleClose,
  handleNext,
  scanAvailable,
  paymentMode,
  setPaymentMode,
  topSlot = null,
}) {
  const subtotal = checkoutQuote?.netAmount ?? netAmount(products);
  const vat = checkoutQuote?.vatAmount ?? vatAmount(products);
  const fee = checkoutQuote?.transactionFee ?? transactionFee(products);
  const total = checkoutQuote?.total ?? totalAmount(products);
  const hbxTotal = USDC_TO_HBX_RATE > 0 ? total * USDC_TO_HBX_RATE : null;
  return (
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
        {topSlot}
        {scanAvailable && (
          <fieldset className="checkoutPaymentMode">
            <legend>Pay using</legend>
            <div className="checkoutPaymentModeOptions">
              <label className={paymentMode === "wallet" ? "is-selected" : ""}>
                <input
                  type="radio"
                  name="checkout-payment-mode"
                  value="wallet"
                  checked={paymentMode === "wallet"}
                  onChange={() => setPaymentMode("wallet")}
                />
                <span>Wallet extension</span>
              </label>
              <label className={paymentMode === "scan" ? "is-selected" : ""}>
                <input
                  type="radio"
                  name="checkout-payment-mode"
                  value="scan"
                  checked={paymentMode === "scan"}
                  onChange={() => setPaymentMode("scan")}
                />
                <span>Scan QR code</span>
              </label>
            </div>
          </fieldset>
        )}
        <Box className="walletStatusRow">
          <span className="walletStatusLabel">
            {paymentMode === "scan" ? "Pay on your phone" : "Wallet"}
          </span>
          <span className="walletStatusValue">
            {paymentMode === "scan"
              ? "No desktop wallet needed"
              : walletAddress
                ? `${walletAddress.slice(0, 6)}…${walletAddress.slice(-4)}`
                : "Not connected"}
          </span>
        </Box>

        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}
        {!availablePaymentMethods.length && (
          <Alert severity="warning" sx={{ mb: 2 }}>
            These products do not share an accepted payment currency. Remove one
            product before checkout.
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
            <span>{formatUsdc(subtotal)} USDC</span>
          </div>
          <div className="summaryRow">
            <span>VAT (16%)</span>
            <span>{formatUsdc(vat)} USDC</span>
          </div>
          <div className="summaryRow">
            <span>Transaction fee (1.6%)</span>
            <span>{formatUsdc(fee)} USDC</span>
          </div>
          {isConsignmentOrder(products) && (
            <div className="summaryRow">
              <span>Supplier settlement (est.)</span>
              <span>{formatUsdc(totalSupplierAmount(products))} USDC</span>
            </div>
          )}
          <div className="summaryRow summaryTotal">
            <span>Total to pay</span>
            <span>{formatUsdc(total)} USDC</span>
          </div>
          {paymentMethod === "HBX" && hbxTotal !== null && (
            <div className="summaryNote">
              Pay about {formatHbx(hbxTotal)} HBX
              <br />
              USDC equivalent: {formatUsdc(total)} USDC
            </div>
          )}
        </Box>

        {availablePaymentMethods.length > 0 && (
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
              {availablePaymentMethods.map((method) => (
                <MenuItem value={method} key={method}>
                  {method === "HBX" ? "$HBX" : "USDC"}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        )}
      </DialogContent>

      <DialogActions className="paymentDialogActions">
        <Button className="paymentCancelBtn" onClick={handleClose}>
          Cancel
        </Button>
        <Button
          className="paymentDoneBtn"
          disabled={
            (paymentMode !== "scan" && !walletAddress) ||
            !availablePaymentMethods.length
          }
          onClick={handleNext}
        >
          Next
        </Button>
      </DialogActions>
    </>
  );
}
