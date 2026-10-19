import { Alert, Button } from "@mui/material";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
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
  const { t } = useTranslation();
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
              {t("merchant.storeProfileStatusNotices.renewNow")}
            </Button>
          }
        >
          {t("merchant.storeProfileStatusNotices.yourPublicListingIsPaid")}{" "}
          {formatFeeDate(paidUntil)}
          {t("merchant.storeProfileStatusNotices.renewForAnotherYear")}
          {PUBLICATION_FEE_USDC}{" "}
          {t("merchant.storeProfileStatusNotices.usdcToStayOnThe")}
        </Alert>
      )}
      {lapsedListing && (
        <Alert severity="info" sx={{ mb: 2 }}>
          {t("merchant.storeProfileStatusNotices.yourAnnualPublicListingFee")}{" "}
          {formatFeeDate(store?.publicationLapsedAt)}
          {t("merchant.storeProfileStatusNotices.soYourStoreIsPrivate")}{" "}
          {PUBLICATION_FEE_USDC}{" "}
          {t("merchant.storeProfileStatusNotices.usdcAnnualFeeItReturns")}
        </Alert>
      )}
      {!uploadPresetConfigured && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          {t("merchant.storeProfileStatusNotices.imageUploadIsnTConfigured")}
        </Alert>
      )}
    </>
  );
}
