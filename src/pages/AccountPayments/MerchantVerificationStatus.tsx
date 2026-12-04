import { Alert } from "@mui/material";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import type { SavedTenantPaymentConfig } from "../../api/tenantConfigApi";

type MerchantVerification = NonNullable<
  NonNullable<SavedTenantPaymentConfig["paymentSetup"]>["merchantVerification"]
>;

export function MerchantVerificationStatus({
  verification,
}: {
  verification: MerchantVerification | null | undefined;
}) {
  const { t } = useTranslation();
  if (!verification) return null;
  const messageKey = `payments.merchantVerification.status.${verification.status}`;
  const severity =
    verification.status === "VERIFIED"
      ? "success"
      : verification.required
        ? "warning"
        : "info";
  return (
    <Alert severity={severity} className="paymentsAlert">
      <strong>{t("payments.merchantVerification.title")}: </strong>
      {t(messageKey, { defaultValue: verification.status })}
      {verification.legacy &&
        !verification.required &&
        verification.status === "LEGACY_UNVERIFIED" && (
          <p>{t("payments.merchantVerification.legacyAllowed")}</p>
        )}
      {verification.required && verification.status !== "VERIFIED" && (
        <p>
          {t("payments.merchantVerification.required")}{" "}
          <a
            href="https://ivanabeta.habixgroup.top/merchant-verification"
            target="_blank"
            rel="noopener noreferrer"
          >
            {t("payments.merchantVerification.open")}
          </a>
        </p>
      )}
    </Alert>
  );
}
