import React from "react";
import { DialogContent, DialogActions, Button, Typography, Box, Alert, Link } from "@mui/material";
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
  hasProducts,
  handleDownloadTickets,
  handleDownloadReceipt,
}) {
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
            <Alert severity="warning" sx={{ mt: 2, textAlign: "left" }}>
              Your payment went through, but we couldn&apos;t save the
              order record. If this purchase included event tickets, email{" "}
              <strong>main@habixgroup.top</strong> with your transaction
              signature and we&apos;ll issue them.
              <Button
                size="small"
                sx={{ mt: 1, display: "block" }}
                onClick={retrySaveOrder}
              >
                Retry saving order
              </Button>
            </Alert>
          )}
          {mustDownloadFirst && (
            <Typography variant="caption" color="text.disabled">
              {`Download your ticket${
                completedOrder.tickets.length > 1 ? "s" : ""
              } to continue. This is the only chance to save them.`}
            </Typography>
          )}
        </Box>
      </DialogContent>
      <DialogActions className="paymentDialogActions paymentSuccessActions">
        {hasTickets && (
          <Button
            className="paymentDoneBtn"
            onClick={handleDownloadTickets}
          >
            {completedOrder.tickets.length > 1
              ? `Download ${completedOrder.tickets.length} tickets`
              : "Download ticket"}
          </Button>
        )}
        {hasProducts && (
          <Button
            className="paymentCancelBtn"
            onClick={handleDownloadReceipt}
          >
            Download receipt copy
          </Button>
        )}
        <Button
          className={
            hasTickets || completedOrder
              ? "paymentCancelBtn"
              : "paymentDoneBtn"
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
