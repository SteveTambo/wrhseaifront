import { Alert, Button } from "@mui/material";
import { PUBLICATION_FEE_USDC } from "../../components/StorePublicationPaymentDialog/StorePublicationPaymentDialog";
interface StoreProfileStatusNoticesProps {
  renewalDue: boolean;
  openRenewal: () => void;
  paidUntil: string | null;
  formatFeeDate: (value: string | null | undefined) => string;
  lapsedListing: boolean;
  store: { publicationLapsedAt?: string | null } | null;
  uploadPresetConfigured: boolean;
}

export default function StoreProfileStatusNotices({
  props,
}: {
  props: StoreProfileStatusNoticesProps;
}) {
  const {
    renewalDue,
    openRenewal,
    paidUntil,
    formatFeeDate,
    lapsedListing,
    store,
    uploadPresetConfigured,
  } = props;
  return (
    <>
      {renewalDue && (
        <Alert
          severity="warning"
          sx={{ mb: 2 }}
          action={
            <Button color="inherit" size="small" onClick={openRenewal}>
              Renew now
            </Button>
          }
        >
          Your public listing is paid until {formatFeeDate(paidUntil)}. Renew
          for another year ({PUBLICATION_FEE_USDC} USDC) to stay on the
          marketplace. After that date the store becomes private until you
          renew.
        </Alert>
      )}
      {lapsedListing && (
        <Alert severity="info" sx={{ mb: 2 }}>
          Your annual public listing fee ran out on{" "}
          {formatFeeDate(store?.publicationLapsedAt)}, so your store is private
          for now. Switch it back to public and save to pay the{" "}
          {PUBLICATION_FEE_USDC} USDC annual fee. It returns to the marketplace
          straight away, without a new review.
        </Alert>
      )}
      {!uploadPresetConfigured && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          Image upload isn't configured yet (VITE_CLOUDINARY_UPLOAD_PRESET is
          missing). You can still paste image URLs directly below.
        </Alert>
      )}
    </>
  );
}
