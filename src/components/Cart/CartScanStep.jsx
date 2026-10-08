import React, { useEffect, useState } from "react";
import {
  Alert,
  Button,
  DialogActions,
  DialogContent,
  Typography,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import { formatHbx, formatUsdc } from "../../lib/money";
import { USDC_TO_HBX_RATE } from "../../lib/orderTotals";

/** @param {{
 * scan: import("../../lib/checkoutScan").PendingCheckoutScan & { qrUrl: string },
 * waiting: boolean, loading: boolean, error: string|null,
 * onClose: () => void, onNewCode: () => void, onRecheck: () => void,
 * }} props */
export default function CartScanStep({
  scan,
  waiting,
  loading,
  error,
  onClose,
  onNewCode,
  onRecheck,
}) {
  const [qrImage, setQrImage] = useState("");
  const [qrFailed, setQrFailed] = useState(false);
  const [now, setNow] = useState(Date.now());
  const remaining = Math.max(
    0,
    Math.ceil((Date.parse(scan.expiresAt) - now) / 1000),
  );
  const expiresIn = `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, "0")}`;
  useEffect(() => {
    let active = true;
    setQrImage("");
    setQrFailed(false);
    import("qrcode")
      .then(({ default: QRCode }) =>
        QRCode.toDataURL(scan.qrUrl, {
          width: 280,
          margin: 4,
          errorCorrectionLevel: "M",
        }),
      )
      .then((image) => {
        if (active) setQrImage(image);
      })
      .catch(() => {
        if (active) setQrFailed(true);
      });
    return () => {
      active = false;
    };
  }, [scan.qrUrl]);
  useEffect(() => {
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [scan.expiresAt]);
  return (
    <>
      <div className="paymentDialogHeader">
        <Typography variant="h6" className="paymentDialogTitle">
          Scan to pay
        </Typography>
        <button
          type="button"
          className="paymentDialogClose"
          onClick={onClose}
          aria-label="Close"
        >
          <CloseIcon fontSize="small" />
        </button>
      </div>
      <DialogContent className="paymentDialogContent scanPaymentContent">
        <p>
          Scan with a Solana Pay-compatible wallet on your phone, then approve
          the payment there.
        </p>
        <strong className="scanPaymentTotal">
          {formatUsdc(scan.order.totals.total)} USDC
        </strong>
        {scan.paymentMethod === "HBX" && USDC_TO_HBX_RATE > 0 && (
          <p>
            Pay approximately{" "}
            {formatHbx(scan.order.totals.total * USDC_TO_HBX_RATE)} HBX. Your
            wallet shows the exact amount.
          </p>
        )}
        <div className="scanPaymentQr">
          {remaining > 0 && qrImage ? (
            <img
              src={qrImage}
              width="280"
              height="280"
              alt={`Scan to pay ${formatUsdc(scan.order.totals.total)} USDC${scan.paymentMethod === "HBX" ? " equivalent in HBX" : ""}`}
            />
          ) : (
            <p>
              {remaining === 0
                ? "This QR code has expired."
                : qrFailed
                  ? "Could not display the QR code."
                  : "Preparing QR code…"}
            </p>
          )}
        </div>
        {qrFailed && remaining > 0 && (
          <>
            <p>Open this payment link in a compatible wallet:</p>
            <input
              className="scanPaymentLink"
              aria-label="Solana Pay payment link"
              readOnly
              value={scan.qrUrl}
              onFocus={(event) => event.target.select()}
            />
          </>
        )}
        <p>
          {remaining > 0
            ? `Code expires in ${expiresIn}`
            : "Checking for a payment made before expiry."}
        </p>
        <p role="status" aria-live="polite">
          {waiting ? "Waiting for payment…" : "Payment confirmation paused."}
        </p>
        {error && <Alert severity="warning">{error}</Alert>}
        <p className="scanPaymentNote">
          Keep this tab open for your receipt. Closing this window stops
          checking here; it does not cancel a payment on your phone.
        </p>
      </DialogContent>
      <DialogActions className="paymentDialogActions scanPaymentActions">
        <Button className="paymentCancelBtn" onClick={onClose}>
          Cancel
        </Button>
        {!waiting && (
          <Button onClick={onRecheck} disabled={loading}>
            Recheck payment
          </Button>
        )}
        <Button
          className="paymentDoneBtn"
          onClick={onNewCode}
          disabled={(loading && !waiting) || remaining > 0}
        >
          New QR code
        </Button>
      </DialogActions>
    </>
  );
}
