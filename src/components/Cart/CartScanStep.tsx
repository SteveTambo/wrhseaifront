import { useEffect, useRef, useState } from "react";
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
import type { ScanPaymentIntent } from "../../lib/checkoutScan";

interface CartScanStepProps {
  scan: ScanPaymentIntent & {
    qrUrl: string;
    totalUsdc?: number;
    order?: { totals: { total: number } };
  };
  waiting: boolean;
  loading: boolean;
  error: string | null;
  onClose: () => void;
  onNewCode: () => void;
  onRecheck: () => void;
  confirmationText?: string;
  autoReleaseMs?: number;
  titleId?: string;
}

function useQrImage(url: string) {
  const [image, setImage] = useState("");
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    setImage("");
    setFailed(false);
    import("qrcode")
      .then(({ default: QRCode }) =>
        QRCode.toDataURL(url, {
          width: 280,
          margin: 4,
          errorCorrectionLevel: "M",
        }),
      )
      .then((value) => {
        if (active) setImage(value);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [url]);
  return { image, failed };
}

function ScanPaymentHeader({
  onClose,
  titleId,
}: Pick<CartScanStepProps, "onClose" | "titleId">) {
  return (
    <div className="paymentDialogHeader">
      <Typography variant="h6" className="paymentDialogTitle" id={titleId}>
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
  );
}

export default function CartScanStep({
  scan,
  waiting,
  loading,
  error,
  onClose,
  onNewCode,
  onRecheck,
  confirmationText = "Keep this tab open. Your receipt appears here.",
  // When set, an expired code re-runs the guarded "New QR code" check on this
  // interval, so the stale code clears itself once it is safe. Only for flows
  // where that check merely returns to the cart (it must not start a payment).
  autoReleaseMs = 0,
  titleId,
}: CartScanStepProps) {
  const { image: qrImage, failed: qrFailed } = useQrImage(scan.qrUrl);
  const [now, setNow] = useState(Date.now());
  const remaining = Math.max(
    0,
    Math.ceil((Date.parse(scan.expiresAt) - now) / 1000),
  );
  const expiresIn = `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, "0")}`;
  useEffect(() => {
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [scan.expiresAt]);
  const expired = remaining === 0;
  const onNewCodeRef = useRef(onNewCode);
  onNewCodeRef.current = onNewCode;
  const checking = loading && !waiting;
  useEffect(() => {
    if (!autoReleaseMs || !expired || checking) return undefined;
    const timer = setInterval(() => void onNewCodeRef.current(), autoReleaseMs);
    return () => clearInterval(timer);
  }, [autoReleaseMs, expired, checking]);
  const urgent = !expired && remaining <= 60;
  const totalUsdc = scan.totalUsdc ?? scan.order?.totals.total ?? 0;
  const total = formatUsdc(totalUsdc);
  return (
    <>
      <ScanPaymentHeader onClose={onClose} titleId={titleId} />
      <DialogContent className="paymentDialogContent scanPaymentContent">
        <div className="scanPaymentAmount">
          <span className="scanPaymentAmountLabel">Total to pay</span>
          <strong className="scanPaymentTotal">{total} USDC</strong>
          {scan.paymentMethod === "HBX" && USDC_TO_HBX_RATE > 0 && (
            <span className="scanPaymentHbx">
              About {formatHbx(totalUsdc * USDC_TO_HBX_RATE)} HBX. Your wallet
              shows the exact amount.
            </span>
          )}
        </div>
        <div
          className={`scanPaymentQr${expired ? " scanPaymentQr--expired" : ""}`}
        >
          {!expired && qrImage ? (
            <img
              src={qrImage}
              width="280"
              height="280"
              alt={`Scan to pay ${total} USDC${scan.paymentMethod === "HBX" ? " equivalent in HBX" : ""}`}
            />
          ) : (
            <p>
              {expired
                ? "This QR code has expired."
                : qrFailed
                  ? "Could not display the QR code."
                  : "Preparing QR code…"}
            </p>
          )}
        </div>
        {qrFailed && !expired && (
          <div className="scanPaymentLinkBox">
            <label htmlFor="scan-payment-link">
              Open this payment link in a compatible wallet
            </label>
            <input
              id="scan-payment-link"
              className="scanPaymentLink"
              aria-label="Solana Pay payment link"
              readOnly
              value={scan.qrUrl}
              onFocus={(event) => event.target.select()}
            />
          </div>
        )}
        <div className="scanPaymentMeta">
          <span
            role="status"
            aria-live="polite"
            className={`scanPaymentStatus${waiting ? " is-waiting" : ""}`}
          >
            <span className="scanPaymentDot" aria-hidden="true" />
            {waiting ? "Waiting for payment…" : "Payment check paused"}
          </span>
          <span
            className={`scanPaymentTimer${urgent ? " is-urgent" : ""}`}
            aria-label={
              expired ? "Code expired" : `Code expires in ${expiresIn}`
            }
          >
            {expired ? "Expired" : expiresIn}
          </span>
        </div>
        {expired && (
          <p className="scanPaymentHint">
            Checking for a payment made before expiry. This takes a minute or
            two, and the code clears on its own once it is safe.
          </p>
        )}
        {error && (
          <Alert severity="warning" className="scanPaymentAlert">
            {error}
          </Alert>
        )}
        <ol className="scanPaymentSteps">
          <li>Open a Solana Pay wallet, such as Phantom, on your phone.</li>
          <li>Scan this code and approve the payment there.</li>
          <li>{confirmationText}</li>
        </ol>
        <p className="scanPaymentNote">
          Closing this window stops checking here; it does not cancel a payment
          on your phone.
        </p>
      </DialogContent>
      <DialogActions className="paymentDialogActions scanPaymentActions">
        <Button className="paymentCancelBtn" onClick={onClose}>
          Cancel
        </Button>
        {!waiting && (
          <Button
            className="paymentCancelBtn"
            onClick={onRecheck}
            disabled={loading}
          >
            Recheck payment
          </Button>
        )}
        <Button
          className={expired ? "paymentDoneBtn" : "paymentCancelBtn"}
          onClick={onNewCode}
          disabled={(loading && !waiting) || remaining > 0}
        >
          New QR code
        </Button>
      </DialogActions>
    </>
  );
}
