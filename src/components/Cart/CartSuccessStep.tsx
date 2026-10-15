import { isAdmission } from "../../lib/cinema";

import type { CSSProperties } from "react";
import {
  DialogContent,
  DialogActions,
  Button,
  Typography,
  Box,
  Alert,
  CircularProgress,
  Link,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import FileDownloadOutlinedIcon from "@mui/icons-material/FileDownloadOutlined";
import { buildPaymentExplorerUrl } from "../../lib/paymentExplorer";
import { paidAmountForOrder } from "../../lib/orderTotals";
import { formatHbx, formatUsdc } from "../../lib/money";
import type { CompletedOrder as SolanaCompletedOrder } from "../../hooks/payment/types";
import type { Completed as EvmCompletedOrder } from "../../hooks/useEvmPaymentFlow";

interface CartSuccessStepProps {
  recordingOrder: boolean;
  mustDownloadFirst: boolean;
  handleClose: () => void;
  customer: { email?: unknown };
  txSignature: string | null;
  orderRecordFailed: boolean;
  retrySaveOrder: () => void;
  completedOrder:
    | ((SolanaCompletedOrder | EvmCompletedOrder) & {
        paymentChain?: string;
      })
    | null;
  hasTickets: boolean;
  ticketPdfFailed: boolean;
  hasProducts: boolean;
  handleDownloadTickets: () => void;
  handleDownloadReceipt: () => void;
}

const BURST_DOTS = 8;

// Ring and tick draw in, then a halo and a small burst. Decorative only;
// the heading carries the meaning, and reduced motion shows the end state.
function SuccessBadge() {
  return (
    <div className="paymentSuccessBadge" aria-hidden="true">
      <span className="paymentSuccessHalo" />
      <span className="paymentSuccessBurst">
        {Array.from({ length: BURST_DOTS }, (_, i) => (
          <span
            key={i}
            style={
              {
                "--burst-angle": `${(360 / BURST_DOTS) * i}deg`,
              } as CSSProperties & { "--burst-angle": string }
            }
          />
        ))}
      </span>
      <svg className="paymentSuccessMark" viewBox="0 0 52 52">
        <circle className="paymentSuccessRing" cx="26" cy="26" r="24" />
        <path className="paymentSuccessTick" d="M15.5 27.5l7 7 14-15" />
      </svg>
    </div>
  );
}

function SuccessPaymentDetails({
  completedOrder,
  txSignature,
}: Pick<CartSuccessStepProps, "completedOrder" | "txSignature">) {
  const explorerUrl = txSignature
    ? buildPaymentExplorerUrl(txSignature, completedOrder?.paymentChain)
    : null;
  if (!completedOrder?.totals && !txSignature) return null;
  return (
    <dl className="paymentSuccessDetails">
      {completedOrder?.totals && (
        <div className="paymentSuccessRow">
          <dt>Amount paid</dt>
          <dd className="paymentSuccessAmount">
            {completedOrder.paymentMethod === "HBX"
              ? `${formatHbx(paidAmountForOrder(completedOrder))} HBX`
              : `$${formatUsdc(paidAmountForOrder(completedOrder))} ${completedOrder.paymentMethod || "USDC"}`}
          </dd>
        </div>
      )}
      {txSignature && (
        <div className="paymentSuccessRow">
          <dt>Transaction</dt>
          <dd>
            {explorerUrl ? (
              <Link
                href={explorerUrl}
                target="_blank"
                rel="noopener noreferrer"
                title={txSignature}
                underline="hover"
                className="paymentSuccessTx"
              >
                {txSignature.slice(0, 6)}…{txSignature.slice(-6)}
                <OpenInNewIcon aria-hidden="true" />
                <span className="srOnly"> (opens block explorer)</span>
              </Link>
            ) : (
              <span title={txSignature}>
                {txSignature.slice(0, 6)}…{txSignature.slice(-6)} (local test)
              </span>
            )}
          </dd>
        </div>
      )}
    </dl>
  );
}

function DoneButton({
  className,
  onClick,
  disabled,
  recordingOrder,
  mustDownloadFirst,
}: {
  className: string;
  onClick: () => void;
  disabled: boolean;
  recordingOrder: boolean;
  mustDownloadFirst: boolean;
}) {
  return (
    <Button className={className} onClick={onClick} disabled={disabled}>
      {recordingOrder
        ? "Finalising…"
        : mustDownloadFirst
          ? "Download to continue"
          : "Done"}
    </Button>
  );
}

function SuccessActions({
  hasTickets,
  hasProducts,
  ticketCount,
  handleClose,
  handleDownloadTickets,
  handleDownloadReceipt,
  recordingOrder,
  mustDownloadFirst,
}: {
  hasTickets: boolean;
  hasProducts: boolean;
  ticketCount: number;
  handleClose: () => void;
  handleDownloadTickets: () => void;
  handleDownloadReceipt: () => void;
  recordingOrder: boolean;
  mustDownloadFirst: boolean;
}) {
  return (
    <DialogActions className="paymentDialogActions paymentSuccessActions">
      {hasTickets && (
        <Button
          className="paymentDoneBtn"
          onClick={handleDownloadTickets}
          startIcon={<FileDownloadOutlinedIcon />}
        >
          {ticketCount > 1
            ? `Download ${ticketCount} tickets`
            : "Download ticket"}
        </Button>
      )}
      {!hasTickets && (
        <DoneButton
          className="paymentDoneBtn"
          onClick={handleClose}
          disabled={recordingOrder || mustDownloadFirst}
          recordingOrder={recordingOrder}
          mustDownloadFirst={mustDownloadFirst}
        />
      )}
      {hasProducts && (
        <Button
          className="paymentCancelBtn"
          onClick={handleDownloadReceipt}
          startIcon={<FileDownloadOutlinedIcon />}
        >
          Download receipt copy
        </Button>
      )}
      {hasTickets && (
        <DoneButton
          className="paymentCancelBtn"
          onClick={handleClose}
          disabled={recordingOrder || mustDownloadFirst}
          recordingOrder={recordingOrder}
          mustDownloadFirst={mustDownloadFirst}
        />
      )}
    </DialogActions>
  );
}

export default function CartSuccessStep({
  recordingOrder,
  mustDownloadFirst,
  handleClose,
  customer,
  txSignature,
  orderRecordFailed,
  retrySaveOrder,
  completedOrder,
  hasTickets,
  ticketPdfFailed,
  hasProducts,
  handleDownloadTickets,
  handleDownloadReceipt,
}: CartSuccessStepProps) {
  const customerEmail =
    typeof customer.email === "string" ? customer.email : "";
  // From the cart, since tickets only come back once the order is saved.
  const includesTickets = Boolean(completedOrder?.items?.some(isAdmission));
  return (
    <>
      <div className="paymentDialogHeader paymentDialogHeader--minimal">
        {!recordingOrder && !mustDownloadFirst && (
          <button
            type="button"
            className="paymentDialogClose"
            onClick={handleClose}
            aria-label="Close"
          >
            <CloseIcon fontSize="small" />
          </button>
        )}
      </div>
      <DialogContent className="paymentDialogContent" sx={{ pt: 0 }}>
        <Box
          className="paymentSuccess"
          display="flex"
          flexDirection="column"
          alignItems="center"
          textAlign="center"
          py={1}
          gap={1.5}
        >
          <SuccessBadge />
          <Typography
            variant="h5"
            fontWeight={700}
            className="paymentSuccessTitle"
          >
            Payment Successful!
          </Typography>
          <Typography
            variant="body1"
            color="text.secondary"
            className="paymentSuccessLead"
          >
            {recordingOrder
              ? "Your payment is confirmed. We are sending your receipt to "
              : orderRecordFailed
                ? "Your payment is confirmed. Your receipt will be emailed to "
                : "Your order has been confirmed. Your receipt was sent to "}
            <strong>{customerEmail}.</strong>
          </Typography>
          {recordingOrder && (
            <div className="paymentFinalising" role="status" aria-live="polite">
              <CircularProgress size={20} thickness={5} />
              <span>
                {includesTickets
                  ? "Saving your order and creating your tickets…"
                  : "Saving your order…"}{" "}
                This takes a few seconds.
              </span>
            </div>
          )}
          <SuccessPaymentDetails
            completedOrder={completedOrder}
            txSignature={txSignature}
          />
          {orderRecordFailed && (
            // wrhseapi's payment settlement consumer saves paid orders from the
            // payment service's events and emails the receipt, ticket codes
            // and collection code, so the buyer doesn't need to act.
            <Alert severity="info" sx={{ mt: 2, textAlign: "left" }}>
              Saving your order is taking longer than usual. It will be saved
              automatically within a few minutes, and your receipt
              {includesTickets ? " and ticket codes" : ""} will be emailed to
              you. Do not pay again. If nothing arrives within an hour, email{" "}
              <strong>main@habixgroup.top</strong> with your transaction
              signature.
              <Button
                size="small"
                sx={{ mt: 1, display: "block" }}
                onClick={retrySaveOrder}
              >
                Try saving it now
              </Button>
            </Alert>
          )}
          {mustDownloadFirst && (
            <Typography variant="caption" color="text.disabled">
              {`Download your ticket${
                (completedOrder?.tickets?.length ?? 0) > 1 ? "s" : ""
              } to continue. The QR codes are only in this download; your confirmation email has the codes to type in at the door.`}
            </Typography>
          )}
          {ticketPdfFailed && (
            <Alert severity="info" sx={{ mt: 1, textAlign: "left" }}>
              We couldn&apos;t create your ticket PDF. Your admission codes are
              in the confirmation email to <strong>{customerEmail}</strong>, and
              the door can type them in.
            </Alert>
          )}
        </Box>
      </DialogContent>
      <SuccessActions
        hasTickets={hasTickets}
        hasProducts={hasProducts}
        ticketCount={completedOrder?.tickets?.length ?? 0}
        handleClose={handleClose}
        handleDownloadTickets={handleDownloadTickets}
        handleDownloadReceipt={handleDownloadReceipt}
        recordingOrder={recordingOrder}
        mustDownloadFirst={mustDownloadFirst}
      />
    </>
  );
}
