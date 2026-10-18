import type { ReactNode } from "react";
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
import type { CheckoutProduct, PaymentMethod } from "../../hooks/payment/types";
import { useTranslation } from "../../i18n";

interface CartMethodStepProps {
  walletAddress: string | null;
  products: CheckoutProduct[];
  checkoutQuote?: {
    netAmount?: number;
    vatAmount?: number;
    transactionFee?: number;
    total?: number;
  } | null;
  availablePaymentMethods: PaymentMethod[];
  paymentMethod: PaymentMethod;
  setPaymentMethod: (method: PaymentMethod) => void;
  error: string | null;
  handleClose: () => void;
  handleNext: () => void;
  scanAvailable: boolean;
  paymentMode: "wallet" | "scan";
  setPaymentMode: (mode: "wallet" | "scan") => void;
  topSlot?: ReactNode;
}

function CheckoutModeSelector({
  paymentMode,
  setPaymentMode,
}: Pick<CartMethodStepProps, "paymentMode" | "setPaymentMode">) {
  const { t } = useTranslation();
  return (
    <fieldset className="checkoutPaymentMode">
      <legend>{t("checkout.payUsing")}</legend>
      <div className="checkoutPaymentModeOptions">
        <label className={paymentMode === "wallet" ? "is-selected" : ""}>
          <input
            type="radio"
            name="checkout-payment-mode"
            value="wallet"
            checked={paymentMode === "wallet"}
            onChange={() => setPaymentMode("wallet")}
          />
          <span>{t("checkout.walletExtension")}</span>
        </label>
        <label className={paymentMode === "scan" ? "is-selected" : ""}>
          <input
            type="radio"
            name="checkout-payment-mode"
            value="scan"
            checked={paymentMode === "scan"}
            onChange={() => setPaymentMode("scan")}
          />
          <span>{t("checkout.scanQr")}</span>
        </label>
      </div>
    </fieldset>
  );
}

function CheckoutHeader({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  return (
    <div className="paymentDialogHeader">
      <Typography variant="h6" className="paymentDialogTitle">
        {t("checkout.paymentCheckout")}
      </Typography>
      <button
        type="button"
        className="paymentDialogClose"
        onClick={onClose}
        aria-label={t("checkout.close")}
      >
        <CloseIcon fontSize="small" />
      </button>
    </div>
  );
}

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
}: CartMethodStepProps) {
  const { t } = useTranslation();
  const subtotal = checkoutQuote?.netAmount ?? netAmount(products);
  const vat = checkoutQuote?.vatAmount ?? vatAmount(products);
  const fee = checkoutQuote?.transactionFee ?? transactionFee(products);
  const total = checkoutQuote?.total ?? totalAmount(products);
  const hbxTotal = USDC_TO_HBX_RATE > 0 ? total * USDC_TO_HBX_RATE : null;
  return (
    <>
      <CheckoutHeader onClose={handleClose} />
      <DialogContent className="paymentDialogContent" sx={{ pt: 0 }}>
        {topSlot}
        {scanAvailable && (
          <CheckoutModeSelector
            paymentMode={paymentMode}
            setPaymentMode={setPaymentMode}
          />
        )}
        <Box className="walletStatusRow">
          <span className="walletStatusLabel">
            {paymentMode === "scan"
              ? t("checkout.payOnPhone")
              : t("checkout.wallet")}
          </span>
          <span className="walletStatusValue">
            {paymentMode === "scan"
              ? t("checkout.noDesktopWallet")
              : walletAddress
                ? `${walletAddress.slice(0, 6)}…${walletAddress.slice(-4)}`
                : t("checkout.notConnected")}
          </span>
        </Box>

        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}
        {!availablePaymentMethods.length && (
          <Alert severity="warning" sx={{ mb: 2 }}>
            {t("checkout.incompatibleCurrencies")}
          </Alert>
        )}

        <Box className="orderSummaryCard">
          {products.map((item) =>
            item.eventStage &&
            EVENT_STAGE_LABELS[
              item.eventStage as keyof typeof EVENT_STAGE_LABELS
            ] ? (
              <div className="summaryRow ticketSummaryRow" key={item.id}>
                <span>{item.title}</span>
                <strong>
                  {t("checkout.ticketStage", {
                    stage:
                      EVENT_STAGE_LABELS[
                        item.eventStage as keyof typeof EVENT_STAGE_LABELS
                      ],
                  })}
                </strong>
              </div>
            ) : null,
          )}
          <div className="summaryRow">
            <span>{t("cart.subtotal")}</span>
            <span>{formatUsdc(subtotal)} USDC</span>
          </div>
          <div className="summaryRow">
            <span>{t("cart.vat")}</span>
            <span>{formatUsdc(vat)} USDC</span>
          </div>
          <div className="summaryRow">
            <span>{t("cart.transactionFee")}</span>
            <span>{formatUsdc(fee)} USDC</span>
          </div>
          {isConsignmentOrder(products) && (
            <div className="summaryRow">
              <span>{t("cart.supplierSettlement")}</span>
              <span>{formatUsdc(totalSupplierAmount(products))} USDC</span>
            </div>
          )}
          <div className="summaryRow summaryTotal">
            <span>{t("checkout.totalToPay")}</span>
            <span>{formatUsdc(total)} USDC</span>
          </div>
          {paymentMethod === "HBX" && hbxTotal !== null && (
            <div className="summaryNote">
              {t("checkout.payAboutHbx", { amount: formatHbx(hbxTotal) })}
              <br />
              {t("checkout.usdcEquivalent", { amount: formatUsdc(total) })}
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
            <InputLabel id="payment-method-label">
              {t("checkout.payWith")}
            </InputLabel>
            <Select
              labelId="payment-method-label"
              label={t("checkout.payWith")}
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
          {t("checkout.cancel")}
        </Button>
        <Button
          className="paymentDoneBtn"
          disabled={
            (paymentMode !== "scan" && !walletAddress) ||
            !availablePaymentMethods.length
          }
          onClick={handleNext}
        >
          {t("checkout.next")}
        </Button>
      </DialogActions>
    </>
  );
}
