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
  hbxAmount,
  isConsignmentOrder,
  totalSupplierAmount,
} from "../../lib/orderTotals";

export default function CartMethodStep({
  walletAddress,
  products,
  paymentMethod,
  setPaymentMethod,
  error,
  handleClose,
  handleNext,
}) {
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
            <span>{formatUsdc(netAmount(products))} USDC</span>
          </div>
          <div className="summaryRow">
            <span>VAT (16%)</span>
            <span>{formatUsdc(vatAmount(products))} USDC</span>
          </div>
          <div className="summaryRow">
            <span>Transaction fee (1.6%)</span>
            <span>{formatUsdc(transactionFee(products))} USDC</span>
          </div>
          {isConsignmentOrder(products) && (
            <div className="summaryRow">
              <span>Supplier settlement (est.)</span>
              <span>{formatUsdc(totalSupplierAmount(products))} USDC</span>
            </div>
          )}
          <div className="summaryRow summaryTotal">
            <span>Total to pay</span>
            <span>{formatUsdc(totalAmount(products))} USDC</span>
          </div>
          {paymentMethod === "HBX" && hbxAmount(products) !== null && (
            <div className="summaryNote">
              Pay {formatHbx(hbxAmount(products))} HBX
              <br />
              USDC equivalent: {formatUsdc(totalAmount(products))} USDC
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
  );
}
