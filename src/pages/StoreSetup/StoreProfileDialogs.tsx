import SharedDialog from "../../components/SharedDialog/SharedDialog";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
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
  const { t } = useTranslation();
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
              {qrIsPublic
                ? t("merchant.storeProfileDialogs.storeQrCode")
                : t("merchant.storeProfileDialogs.privateStoreQrCode")}
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setQrDialogOpen(false)}
            aria-label={t("merchant.storeProfileDialogs.close")}
          >
            ×
          </button>
        </div>
        <p>
          {qrIsPublic
            ? t("merchant.storeProfileDialogs.scanThisCodeToOpen")
            : t("merchant.storeProfileDialogs.scanThisCodeToOpen2")}
        </p>
        <div className="qrModalBody">
          {qrGenerating && (
            <CircularProgress
              aria-label={t("merchant.storeProfileDialogs.generatingQrCode")}
            />
          )}
          {qrError && <Alert severity="error">{qrError}</Alert>}
          {!qrGenerating && qrCodeUrl && (
            <img
              src={qrCodeUrl}
              alt={
                qrIsPublic
                  ? t("merchant.storeProfileDialogs.qrCodeForYourStore")
                  : t("merchant.storeProfileDialogs.qrCodeForYourPrivate")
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
            {t("merchant.storeProfileDialogs.close")}
          </button>
        </div>
      </SharedDialog>
    </>
  );
}
