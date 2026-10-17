import SharedDialog from "../../components/SharedDialog/SharedDialog";
import { Alert, CircularProgress } from "@mui/material";
import QrCode2OutlinedIcon from "@mui/icons-material/QrCode2Outlined";
import StorePublicationPaymentDialog from "../../components/StorePublicationPaymentDialog/StorePublicationPaymentDialog";
import type { HeldFee } from "../../hooks/payment/feePaymentTypes";

type StoreProfileDialogsProps = {
  feeDialogOpen: boolean;
  setFeeDialogOpen: (open: boolean) => void;
  handlePublicationPaid: (fee: HeldFee) => Promise<void> | void;
  renewingListing: boolean;
  setRenewingListing: (renewing: boolean) => void;
  relistsLapsed: boolean;
  qrDialogOpen: boolean;
  setQrDialogOpen: (open: boolean) => void;
  qrIsPublic: boolean;
  qrGenerating: boolean;
  qrError: string | null;
  qrCodeUrl: string | null;
};

export default function StoreProfileDialogs({
  props,
}: {
  props: StoreProfileDialogsProps;
}) {
  const {
    feeDialogOpen,
    setFeeDialogOpen,
    handlePublicationPaid,
    renewingListing,
    setRenewingListing,
    relistsLapsed,
    qrDialogOpen,
    setQrDialogOpen,
    qrIsPublic,
    qrGenerating,
    qrError,
    qrCodeUrl,
  } = props;

  return (
    <>
      <StorePublicationPaymentDialog
        open={feeDialogOpen}
        onClose={() => {
          setFeeDialogOpen(false);
          setRenewingListing(false);
        }}
        onPaid={handlePublicationPaid}
        renewal={renewingListing || relistsLapsed}
      />
      <SharedDialog
        open={qrDialogOpen}
        onClose={() => setQrDialogOpen(false)}
        aria-labelledby="private-store-qr-title"
        slotProps={{ paper: { className: "reportModal" } }}
      >
        <div className="reportModalHeader">
          <div className="reportModalTitle">
            <span className="reportModalIcon reportModalIcon--neutral">
              <QrCode2OutlinedIcon fontSize="small" />
            </span>
            <h3 id="private-store-qr-title">
              {qrIsPublic ? "Store QR code" : "Private store QR code"}
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setQrDialogOpen(false)}
            aria-label="Close"
          >
            ×
          </button>
        </div>
        <p>
          {qrIsPublic
            ? "Scan this code to open your store. Print it or share it so buyers can find you."
            : "Scan this code to open your private store link on another device."}
        </p>
        <div className="qrModalBody">
          {qrGenerating && <CircularProgress aria-label="Generating QR code" />}
          {qrError && <Alert severity="error">{qrError}</Alert>}
          {!qrGenerating && qrCodeUrl && (
            <img
              src={qrCodeUrl}
              alt={
                qrIsPublic
                  ? "QR code for your store link"
                  : "QR code for your private store link"
              }
              width="320"
              height="320"
              className="qrModalImage"
            />
          )}
        </div>
        <div className="reportModalButtons">
          <button
            type="button"
            className="reportCancelBtn"
            onClick={() => setQrDialogOpen(false)}
          >
            Close
          </button>
        </div>
      </SharedDialog>
    </>
  );
}
