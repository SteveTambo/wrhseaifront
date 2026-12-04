import { Trans } from "react-i18next";
import type { Dispatch, FormEvent, SetStateAction } from "react";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import { Link } from "react-router-dom";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Typography,
} from "@mui/material";
import KeyOutlinedIcon from "@mui/icons-material/KeyOutlined";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import VisibilityOffOutlinedIcon from "@mui/icons-material/VisibilityOffOutlined";
import CheckCircleOutlinedIcon from "@mui/icons-material/CheckCircleOutlined";
import type {
  SavedTenantPaymentConfig,
  TenantPaymentConfig,
} from "../../api/tenantConfigApi";

type PaymentResult = SavedTenantPaymentConfig | TenantPaymentConfig | null;
type MerchantVerification = NonNullable<
  NonNullable<SavedTenantPaymentConfig["paymentSetup"]>["merchantVerification"]
>;

function MerchantVerificationStatus({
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

export function AccountPaymentsIntro() {
  const { t } = useTranslation();
  return (
    <>
      <div className="paymentsHeader">
        <span className="paymentsHeaderIcon">
          <KeyOutlinedIcon />
        </span>
        <div>
          <Typography variant="h5" className="paymentsHeaderTitle">
            {t("payments.heading")}
          </Typography>
          <Typography variant="body2" className="paymentsHeaderSubtitle">
            {t("payments.subtitle")}
          </Typography>
        </div>
      </div>
      <Box className="paymentsInfoCard">
        <div className="paymentsInfoCardIcon">
          <InfoOutlinedIcon fontSize="small" />
        </div>
        <div>
          <Typography variant="subtitle2" className="paymentsInfoCardTitle">
            {t("payments.noKeyTitle")}
          </Typography>
          <Typography variant="body2" className="paymentsInfoCardBody">
            <Trans
              i18nKey="payments.noKeyBody"
              components={{
                ivana: (
                  // Trans fills the anchor with the translated address.
                  // eslint-disable-next-line jsx-a11y/anchor-has-content
                  <a
                    href="https://ivanabeta.habixgroup.top"
                    target="_blank"
                    rel="noopener noreferrer"
                  />
                ),
              }}
            />
          </Typography>
        </div>
      </Box>
    </>
  );
}

function SavedConnection({ result }: { result: Exclude<PaymentResult, null> }) {
  const { t } = useTranslation();
  return (
    <div className="paymentsResult">
      <span className="paymentsResultIcon">
        <CheckCircleOutlinedIcon fontSize="small" />
      </span>
      <div className="paymentsResultBody">
        <div className="paymentsResultHeading">
          <strong>{t("payments.savedTitle")}</strong>
          <span className="paymentsResultBadge">
            <CheckCircleOutlinedIcon />
            {t("payments.connected")}
          </span>
        </div>
        <dl className="paymentsResultDetails">
          <div>
            <dt>{t("payments.tenant")}</dt>
            <dd>{result.tenantSlug}</dd>
          </div>
          {result.keyPreview && (
            <div>
              <dt>{t("payments.keyOnFile")}</dt>
              <dd className="paymentsResultKey">{result.keyPreview}</dd>
            </div>
          )}
          {result.updatedAt && (
            <div>
              <dt>{t("payments.lastUpdated")}</dt>
              <dd>{new Date(result.updatedAt).toLocaleString()}</dd>
            </div>
          )}
        </dl>
      </div>
    </div>
  );
}

function PaymentReadiness({
  result,
  onRefresh,
}: {
  result: Exclude<PaymentResult, null>;
  onRefresh: () => void;
}) {
  const { t } = useTranslation();
  const merchantVerification = result.paymentSetup?.merchantVerification;
  const verificationNotice = (
    <MerchantVerificationStatus verification={merchantVerification} />
  );
  if (result.paymentSetup?.status === "ready") {
    return (
      <>
        {verificationNotice}
        <section className="paymentsReadyCard" aria-live="polite">
          <div className="paymentsReadyContent">
            <span className="paymentsReadyIcon">
              <CheckCircleOutlinedIcon />
            </span>
            <div className="paymentsReadyMessage">
              <strong>{t("payments.ready")}</strong>
              <p>{t("payments.readyBody")}</p>
              <Button
                component={Link}
                to="/account/store/profile"
                size="small"
                className="paymentsReadyLink"
              >
                {t("payments.continueSetup")}
              </Button>
            </div>
          </div>
          <svg
            className="paymentsFlowGraphic"
            viewBox="0 0 360 76"
            aria-hidden="true"
          >
            <path d="M40 24H320" />
            <circle cx="40" cy="24" r="8" />
            <circle cx="180" cy="24" r="8" />
            <circle cx="320" cy="24" r="8" />
            <path className="paymentsFlowCheck" d="m316 24 3 3 6-7" />
            <text x="40" y="59">
              {t("payments.yourStore")}
            </text>
            <text x="180" y="59">
              {t("payments.ivana")}
            </text>
            <text x="320" y="59">
              {t("payments.treasury")}
            </text>
          </svg>
        </section>
      </>
    );
  }
  if (result.paymentSetup?.status === "incomplete") {
    return (
      <>
        {verificationNotice}
        <Alert severity="warning" className="paymentsAlert">
          <span>{t("payments.incomplete")}</span>
          <div className="paymentsAlertActions">
            <Button
              component="a"
              href="https://ivanabeta.habixgroup.top"
              target="_blank"
              rel="noopener noreferrer"
              size="small"
            >
              {t("payments.openIvana")}
            </Button>
            <Button onClick={onRefresh} size="small">
              {t("payments.refresh")}
            </Button>
          </div>
        </Alert>
      </>
    );
  }
  if (result.paymentSetup?.status === "invalid_key") {
    return (
      <>
        {verificationNotice}
        <Alert severity="error" className="paymentsAlert">
          <span>{t("payments.invalidKey")}</span>
          <div className="paymentsAlertActions">
            <Button
              component="a"
              href="https://ivanabeta.habixgroup.top"
              target="_blank"
              rel="noopener noreferrer"
              size="small"
            >
              {t("payments.openIvana")}
            </Button>
          </div>
        </Alert>
      </>
    );
  }
  return (
    <>
      {verificationNotice}
      <Alert severity="info" className="paymentsAlert">
        <span>{t("payments.unconfirmed")}</span>
        <div className="paymentsAlertActions">
          <Button onClick={onRefresh} size="small">
            {t("payments.checkAgain")}
          </Button>
        </div>
      </Alert>
    </>
  );
}

export function AccountPaymentsStatus({
  loadingConfig,
  configError,
  result,
  onRefresh,
}: {
  loadingConfig: boolean;
  configError: string | null;
  result: PaymentResult;
  onRefresh: () => void;
}) {
  const { t } = useTranslation();
  return (
    <>
      {loadingConfig && (
        <div className="paymentsLoading" role="status" aria-live="polite">
          <div className="paymentsLoadingBar" aria-hidden="true">
            <span />
          </div>
          <span className="paymentsLoadingText">
            <span className="paymentsLoadingPulse" aria-hidden="true" />
            {t("payments.checking")}
          </span>
          {!result && (
            <div className="paymentsSkeleton" aria-hidden="true">
              <span className="paymentsSkeletonIcon" />
              <span className="paymentsSkeletonLines">
                <span />
                <span />
              </span>
            </div>
          )}
        </div>
      )}
      {configError && (
        <Alert severity="warning" className="paymentsAlert">
          {configError}{" "}
          <Button onClick={onRefresh} size="small">
            {t("payments.tryAgain")}
          </Button>
        </Alert>
      )}
      {result && (
        <>
          <SavedConnection result={result} />
          <PaymentReadiness result={result} onRefresh={onRefresh} />
        </>
      )}
    </>
  );
}

export function AccountPaymentsFeedback({
  error,
  success,
}: {
  error: string | null;
  success: string | null;
}) {
  return (
    <>
      {error && (
        <Alert severity="error" className="paymentsAlert">
          {error}
        </Alert>
      )}
      {success && (
        <Alert severity="success" className="paymentsAlert">
          {success}
        </Alert>
      )}
    </>
  );
}

export function TenantPaymentKeyForm({
  result,
  tenantApiKey,
  setTenantApiKey,
  showKey,
  setShowKey,
  saving,
  onSave,
}: {
  result: PaymentResult;
  tenantApiKey: string;
  setTenantApiKey: Dispatch<SetStateAction<string>>;
  showKey: boolean;
  setShowKey: Dispatch<SetStateAction<boolean>>;
  saving: boolean;
  onSave: (event: FormEvent) => void;
}) {
  const { t } = useTranslation();
  return (
    <form onSubmit={onSave} className="paymentsForm" noValidate>
      <label className="paymentsFieldLabel" htmlFor="tenantApiKey">
        {result ? t("payments.rotate") : t("payments.keyLabel")}
      </label>
      <div className="paymentsFieldRow">
        <input
          id="tenantApiKey"
          className="paymentsFieldInput"
          type={showKey ? "text" : "password"}
          value={tenantApiKey}
          onChange={(event) => setTenantApiKey(event.target.value)}
          placeholder={t("payments.keyPlaceholder")}
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck="false"
          required
        />
        <button
          type="button"
          className="paymentsFieldToggle"
          onClick={() => setShowKey((visible) => !visible)}
          aria-label={showKey ? t("payments.hideKey") : t("payments.showKey")}
          tabIndex={-1}
        >
          {showKey ? (
            <VisibilityOffOutlinedIcon fontSize="small" />
          ) : (
            <VisibilityOutlinedIcon fontSize="small" />
          )}
        </button>
      </div>
      <button
        type="submit"
        className="paymentsSaveBtn"
        disabled={saving || !tenantApiKey.trim()}
      >
        {saving ? (
          <CircularProgress size={20} color="inherit" />
        ) : (
          t("payments.save")
        )}
      </button>
    </form>
  );
}
