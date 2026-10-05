// @ts-nocheck
import React from "react";
import {
  DialogContent,
  DialogActions,
  Button,
  Typography,
  Box,
  Alert,
  Link,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import { buildSolscanTxUrl } from "../../lib/solanaCluster";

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
}) {
  // From the cart, since tickets only come back once the order is saved.
  const includesTickets = Boolean(
    completedOrder?.items?.some((item) => item.eventStage),
  );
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
          <Typography variant="body1" color="text.secondary">
            {recordingOrder
              ? "Your payment is confirmed. We are sending your receipt to "
              : orderRecordFailed
                ? "Your payment is confirmed. Your receipt will be emailed to "
                : "Your order has been confirmed. Your receipt was sent to "}
            <strong>{customer.email}.</strong>
          </Typography>
          {txSignature && (
            <Typography variant="caption" color="text.disabled">
              Tx:{" "}
              <Link
                href={buildSolscanTxUrl(txSignature)}
                target="_blank"
                rel="noopener noreferrer"
                title={txSignature}
                underline="hover"
                sx={{
                  fontWeight: 600,
                  color: "primary.main",
                  "&:hover": { color: "primary.dark" },
                }}
              >
                {txSignature.slice(0, 16)}…
              </Link>
            </Typography>
          )}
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
                completedOrder.tickets.length > 1 ? "s" : ""
              } to continue. The QR codes are only in this download; your confirmation email has the codes to type in at the door.`}
            </Typography>
          )}
          {ticketPdfFailed && (
            <Alert severity="info" sx={{ mt: 1, textAlign: "left" }}>
              We couldn&apos;t create your ticket PDF. Your admission codes are
              in the confirmation email to <strong>{customer.email}</strong>,
              and the door can type them in.
            </Alert>
          )}
        </Box>
      </DialogContent>
      <DialogActions className="paymentDialogActions paymentSuccessActions">
        {hasTickets && (
          <Button className="paymentDoneBtn" onClick={handleDownloadTickets}>
            {completedOrder.tickets.length > 1
              ? `Download ${completedOrder.tickets.length} tickets`
              : "Download ticket"}
          </Button>
        )}
        {hasProducts && (
          <Button className="paymentCancelBtn" onClick={handleDownloadReceipt}>
            Download receipt copy
          </Button>
        )}
        <Button
          className={
            hasTickets || completedOrder ? "paymentCancelBtn" : "paymentDoneBtn"
          }
          onClick={handleClose}
          disabled={recordingOrder || mustDownloadFirst}
        >
          {recordingOrder
            ? "Finalising…"
            : mustDownloadFirst
              ? "Download to continue"
              : "Done"}
        </Button>
      </DialogActions>
    </>
  );
}
