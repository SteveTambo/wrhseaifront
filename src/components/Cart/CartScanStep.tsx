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
import { useTranslation } from "../../i18n";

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
  // Voids the code now (when the payment service agrees) instead of waiting
  // for it to expire. Omitted where a flow cannot cancel.
  onCancelPayment?: () => void;
  confirmationText?: string;
  instructionWallet?: string;
  instructionScan?: string;
  newCodeText?: string;
  cancelled?: boolean;
  amountOnPhone?: boolean;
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
  const { t } = useTranslation();
  return (
    <div className="paymentDialogHeader">
      <Typography variant="h6" className="paymentDialogTitle" id={titleId}>
        {t("checkout.scan.title")}
      </Typography>
      <button
        type="button"
        className="paymentDialogClose"
        onClick={onClose}
        aria-label={t("checkout.scan.close")}
      >
        <CloseIcon fontSize="small" />
      </button>
    </div>
  );
}

function ScanPaymentLink({ url }: { url: string }) {
  const { t } = useTranslation();
  const walletConnect = url.startsWith("wc:");
  const label = walletConnect
    ? t("checkout.scan.walletConnectUri")
    : t("checkout.scan.walletLinkLabel");
  return (
    <div className="scanPaymentLinkBox">
      <label htmlFor="scan-payment-link">{label}</label>
      <input
        id="scan-payment-link"
        className="scanPaymentLink"
        aria-label={walletConnect ? label : t("checkout.scan.paymentLink")}
        readOnly
        value={url}
        onFocus={(event) => event.target.select()}
      />
    </div>
  );
}

function ScanPaymentDetails({
  scan,
  waiting,
  error,
  confirmationText,
  instructionWallet,
  instructionScan,
  amountOnPhone,
  cancelled = false,
  expired,
  urgent,
  expiresIn,
  total,
  qrImage,
  qrFailed,
}: Pick<
  CartScanStepProps,
  | "scan"
  | "waiting"
  | "error"
  | "confirmationText"
  | "instructionWallet"
  | "instructionScan"
> & {
  amountOnPhone?: boolean;
  cancelled?: boolean;
  expired: boolean;
  urgent: boolean;
  expiresIn: string;
  total: string;
  qrImage: string;
  qrFailed: boolean;
}) {
  const { t } = useTranslation();
  return (
    <DialogContent className="paymentDialogContent scanPaymentContent">
      <div className="scanPaymentAmount">
        <span className="scanPaymentAmountLabel">
          {t("checkout.scan.total")}
        </span>
        <strong className="scanPaymentTotal">
          {amountOnPhone && scan.totalUsdc == null && !scan.order?.totals.total
            ? t("checkout.scan.arcAmountOnPhone")
            : `${total} USDC`}
        </strong>
        {scan.paymentMethod === "HBX" && USDC_TO_HBX_RATE > 0 && (
          <span className="scanPaymentHbx">
            {t("checkout.scan.amountHbx", {
              amount: formatHbx(
                (scan.totalUsdc ?? scan.order?.totals.total ?? 0) *
                  USDC_TO_HBX_RATE,
              ),
            })}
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
            alt={
              amountOnPhone && scan.totalUsdc == null
                ? t("checkout.scan.arcQrAlt")
                : t(
                    scan.paymentMethod === "HBX"
                      ? "checkout.scan.qrAltHbx"
                      : "checkout.scan.qrAltUsdc",
                    { amount: total },
                  )
            }
          />
        ) : (
          <p>
            {cancelled
              ? t("checkout.scan.arcQrCancelled")
              : expired
                ? t("checkout.scan.expiredMessage")
                : qrFailed
                  ? t("checkout.scan.qrFailed")
                  : t("checkout.scan.preparingQr")}
          </p>
        )}
      </div>
      {qrFailed && !expired && <ScanPaymentLink url={scan.qrUrl} />}
      <div className="scanPaymentMeta">
        <span
          role="status"
          aria-live="polite"
          className={`scanPaymentStatus${waiting ? " is-waiting" : ""}`}
        >
          <span className="scanPaymentDot" aria-hidden="true" />
          {waiting ? t("checkout.scan.waiting") : t("checkout.scan.paused")}
        </span>
        <span
          className={`scanPaymentTimer${urgent ? " is-urgent" : ""}`}
          aria-label={
            expired
              ? cancelled
                ? t("checkout.scan.arcQrCancelled")
                : t("checkout.scan.codeExpired")
              : t("checkout.scan.expiresIn", { time: expiresIn })
          }
        >
          {expired
            ? cancelled
              ? t("checkout.scan.arcQrCancelled")
              : t("checkout.scan.expired")
            : expiresIn}
        </span>
      </div>
      {expired && !cancelled && (
        <p className="scanPaymentHint">{t("checkout.scan.checkingExpired")}</p>
      )}
      {error && (
        <Alert severity="warning" className="scanPaymentAlert">
          {error}
        </Alert>
      )}
      <ol className="scanPaymentSteps">
        <li>{instructionWallet ?? t("checkout.scan.instructionWallet")}</li>
        <li>{instructionScan ?? t("checkout.scan.instructionScan")}</li>
        <li>{confirmationText ?? t("checkout.scan.confirmation")}</li>
      </ol>
      <p className="scanPaymentNote">{t("checkout.scan.closeNote")}</p>
    </DialogContent>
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
  onCancelPayment,
  confirmationText,
  instructionWallet,
  instructionScan,
  newCodeText,
  cancelled = false,
  amountOnPhone = false,
  // When set, an expired code re-runs the guarded "New QR code" check on this
  // interval, so the stale code clears itself once it is safe. Only for flows
  // where that check merely returns to the cart (it must not start a payment).
  autoReleaseMs = 0,
  titleId,
}: CartScanStepProps) {
  const { t } = useTranslation();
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
  const expired = cancelled || remaining === 0;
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
      <ScanPaymentDetails
        scan={scan}
        waiting={waiting}
        error={error}
        confirmationText={confirmationText}
        instructionWallet={instructionWallet}
        instructionScan={instructionScan}
        amountOnPhone={amountOnPhone}
        cancelled={cancelled}
        expired={expired}
        urgent={urgent}
        expiresIn={expiresIn}
        total={total}
        qrImage={qrImage}
        qrFailed={qrFailed}
      />
      <DialogActions className="paymentDialogActions scanPaymentActions">
        <Button className="paymentCancelBtn" onClick={onClose}>
          {t("checkout.scan.close")}
        </Button>
        {onCancelPayment && !expired && (
          <Button
            className="paymentCancelBtn"
            onClick={onCancelPayment}
            disabled={checking}
          >
            {t("checkout.scan.cancelPayment")}
          </Button>
        )}
        {!waiting && (
          <Button
            className="paymentCancelBtn"
            onClick={onRecheck}
            disabled={loading}
          >
            {t("checkout.scan.recheck")}
          </Button>
        )}
        <Button
          className={expired ? "paymentDoneBtn" : "paymentCancelBtn"}
          onClick={onNewCode}
          disabled={loading && !waiting}
        >
          {newCodeText ?? t("checkout.scan.newQr")}
        </Button>
      </DialogActions>
    </>
  );
}
