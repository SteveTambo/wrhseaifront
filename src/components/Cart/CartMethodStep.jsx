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
  canPayWithHbx,
  paymentMethod,
  setPaymentMethod,
  error,
  handleClose,
  handleNext,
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
              Pay {formatHbx(hbxTotal)} HBX
              <br />
              USDC equivalent: {formatUsdc(total)} USDC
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
            {canPayWithHbx && <MenuItem value="HBX">$HBX</MenuItem>}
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
  );
}
