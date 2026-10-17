import type { Dispatch, FormEvent, SetStateAction } from "react";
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

export function AccountPaymentsIntro() {
  return (
    <>
      <div className="paymentsHeader">
        <span className="paymentsHeaderIcon">
          <KeyOutlinedIcon />
        </span>
        <div>
          <Typography variant="h5" className="paymentsHeaderTitle">
            Connect your store&apos;s payments
          </Typography>
          <Typography variant="body2" className="paymentsHeaderSubtitle">
            Paste the IVANA API key you already use for your product catalog.
            This registers it so your storefront can create payment intents
            under your own account.
          </Typography>
        </div>
      </div>
      <Box className="paymentsInfoCard">
        <div className="paymentsInfoCardIcon">
          <InfoOutlinedIcon fontSize="small" />
        </div>
        <div>
          <Typography variant="subtitle2" className="paymentsInfoCardTitle">
            Don&apos;t have a tenant API key yet?
          </Typography>
          <Typography variant="body2" className="paymentsInfoCardBody">
            Register your store at{" "}
            <a
              href="https://ivanabeta.habixgroup.top"
              target="_blank"
              rel="noopener noreferrer"
            >
              ivanabeta.habixgroup.top
            </a>{" "}
            to get one. Before saving it here, make sure you&apos;ve also
            configured your treasury wallet in the IVANA wallet config section.
            Payments can&apos;t settle without one.
          </Typography>
        </div>
      </Box>
    </>
  );
}

function SavedConnection({ result }: { result: Exclude<PaymentResult, null> }) {
  return (
    <div className="paymentsResult">
      <span className="paymentsResultIcon">
        <CheckCircleOutlinedIcon fontSize="small" />
      </span>
      <div className="paymentsResultBody">
        <div className="paymentsResultHeading">
          <strong>IVANA tenant key saved</strong>
          <span className="paymentsResultBadge">
            <CheckCircleOutlinedIcon />
            Connected
          </span>
        </div>
        <dl className="paymentsResultDetails">
          <div>
            <dt>Tenant</dt>
            <dd>{result.tenantSlug}</dd>
          </div>
          {result.keyPreview && (
            <div>
              <dt>Key on file</dt>
              <dd className="paymentsResultKey">{result.keyPreview}</dd>
            </div>
          )}
          {result.updatedAt && (
            <div>
              <dt>Last updated</dt>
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
  if (result.paymentSetup?.status === "ready") {
    return (
      <section className="paymentsReadyCard" aria-live="polite">
        <div className="paymentsReadyContent">
          <span className="paymentsReadyIcon">
            <CheckCircleOutlinedIcon />
          </span>
          <div className="paymentsReadyMessage">
            <strong>Payments are ready</strong>
            <p>
              IVANA confirms your tenant configuration and treasury wallet are
              ready for payments.
            </p>
            <Button
              component={Link}
              to="/account/store/profile"
              size="small"
              className="paymentsReadyLink"
            >
              Continue to store setup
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
            YOUR STORE
          </text>
          <text x="180" y="59">
            IVANA
          </text>
          <text x="320" y="59">
            TREASURY
          </text>
        </svg>
      </section>
    );
  }
  if (result.paymentSetup?.status === "incomplete") {
    return (
      <Alert severity="warning" className="paymentsAlert">
        Your key is saved, but IVANA needs a valid treasury wallet before
        checkout can work. Finish setup in the IVANA Wallets &amp; Mints
        dashboard, then refresh this status.
        <Button
          component="a"
          href="https://ivanabeta.habixgroup.top"
          target="_blank"
          rel="noopener noreferrer"
          size="small"
        >
          Open IVANA
        </Button>
        <Button onClick={onRefresh} size="small">
          Refresh status
        </Button>
      </Alert>
    );
  }
  if (result.paymentSetup?.status === "invalid_key") {
    return (
      <Alert severity="error" className="paymentsAlert">
        IVANA no longer accepts this saved key. Rotate or issue a new key in
        IVANA, then save it here again.
        <Button
          component="a"
          href="https://ivanabeta.habixgroup.top"
          target="_blank"
          rel="noopener noreferrer"
          size="small"
        >
          Open IVANA
        </Button>
      </Alert>
    );
  }
  return (
    <Alert severity="info" className="paymentsAlert">
      The key is saved, but WRHSE could not confirm wallet readiness.
      <Button onClick={onRefresh} size="small">
        Check again
      </Button>
    </Alert>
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
  return (
    <>
      {loadingConfig && (
        <div className="paymentsLoading" role="status" aria-live="polite">
          <div className="paymentsLoadingBar" aria-hidden="true">
            <span />
          </div>
          <span className="paymentsLoadingText">
            <span className="paymentsLoadingPulse" aria-hidden="true" />
            Checking your saved payments connection…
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
            Try again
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
  return (
    <form onSubmit={onSave} className="paymentsForm" noValidate>
      <label className="paymentsFieldLabel" htmlFor="tenantApiKey">
        {result ? "Rotate to a new key" : "Tenant API key"}
      </label>
      <div className="paymentsFieldRow">
        <input
          id="tenantApiKey"
          className="paymentsFieldInput"
          type={showKey ? "text" : "password"}
          value={tenantApiKey}
          onChange={(event) => setTenantApiKey(event.target.value)}
          placeholder="Paste your tenant API key"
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
          aria-label={showKey ? "Hide key" : "Show key"}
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
        {saving ? <CircularProgress size={20} color="inherit" /> : "Save key"}
      </button>
    </form>
  );
}
