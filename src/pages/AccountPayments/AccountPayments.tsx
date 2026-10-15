import React, { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  Box,
  Typography,
  Alert,
  CircularProgress,
  Button,
} from "@mui/material";
import KeyOutlinedIcon from "@mui/icons-material/KeyOutlined";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import VisibilityOffOutlinedIcon from "@mui/icons-material/VisibilityOffOutlined";
import CheckCircleOutlinedIcon from "@mui/icons-material/CheckCircleOutlined";
import {
  type SavedTenantPaymentConfig,
  type TenantPaymentConfig,
  fetchTenantPaymentConfig,
  setTenantPaymentConfig,
} from "../../api/tenantConfigApi";
import { apiErrorMessage } from "../../lib/apiErrorMessage";
import { failValidation } from "../../lib/formValidation";
import "../Signup/Signup.scss";
import "./AccountPayments.scss";
import PaymentChains from "../../components/PaymentChains/PaymentChains";
import { EVM_CHECKOUT_ENABLED } from "../../lib/evmFeature";

// Keys are 32 random bytes as base64url (43 chars) today. Check a minimum
// length and charset rather than an exact length, so a longer key format
// later doesn't get rejected.
const MIN_TENANT_API_KEY_LENGTH = 40;
const BASE64URL_RE = /^[A-Za-z0-9_-]+$/;

function validateTenantApiKey(key: string) {
  if (key.length < MIN_TENANT_API_KEY_LENGTH) {
    return "That doesn't look like a full tenant API key. Check that you copied the whole thing.";
  }
  if (!BASE64URL_RE.test(key)) {
    return "That doesn't look like a tenant API key. It should only contain letters, numbers, - and _.";
  }
  return null;
}

// Logged-in only. Registers or rotates the tenant API key used to create
// payment intents. The key is entered fresh each time and never stored in
// the browser; the API only returns a masked preview. The form stays
// visible after saving, since rotating is as common as first setup.
const AccountPayments = () => {
  const [tenantApiKey, setTenantApiKeyInput] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [result, setResult] = useState<
    SavedTenantPaymentConfig | TenantPaymentConfig | null
  >(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [loadingConfig, setLoadingConfig] = useState(true);
  const [configError, setConfigError] = useState<string | null>(null);

  const loadConfig = useCallback(async () => {
    setLoadingConfig(true);
    setConfigError(null);
    try {
      const saved = await fetchTenantPaymentConfig();
      setResult(saved.hasKey ? saved : null);
    } catch {
      setConfigError("Could not check your saved payments connection.");
    } finally {
      setLoadingConfig(false);
    }
  }, []);

  useEffect(() => {
    loadConfig();
  }, [loadConfig]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    // Pasted keys often carry a trailing newline or space.
    const trimmedKey = tenantApiKey.trim();
    const validationError = trimmedKey
      ? validateTenantApiKey(trimmedKey)
      : "Enter your tenant API key.";
    if (validationError) {
      setError(validationError);
      failValidation(validationError, "tenantApiKey");
      return;
    }

    setSaving(true);
    try {
      const data = await setTenantPaymentConfig({ tenantApiKey: trimmedKey });
      setResult(data);
      setTenantApiKeyInput("");
      setShowKey(false);
      setSuccess("Tenant payments API key saved.");
    } catch (err) {
      setError(
        apiErrorMessage(
          err,
          "Could not save that tenant API key. Check it's correct and try again.",
        ),
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Box className="authPage">
      {/* The key setup, then (once connected) the payment networks as a second card. */}
      <div className="paymentsStack">
        <Box className="authCard paymentsCard" sx={{ maxWidth: 520 }}>
          <div className="paymentsHeader">
            <span className="paymentsHeaderIcon">
              <KeyOutlinedIcon />
            </span>
            <div>
              <Typography variant="h5" className="paymentsHeaderTitle">
                Connect your store&apos;s payments
              </Typography>
              <Typography variant="body2" className="paymentsHeaderSubtitle">
                Paste the IVANA API key you already use for your product
                catalog. This registers it so your storefront can create payment
                intents under your own account.
              </Typography>
            </div>
          </div>

          <Box className="paymentsInfoCard">
            <div className="paymentsInfoCardIcon">
              <InfoOutlinedIcon fontSize="small" />
            </div>
            <div>
              <Typography variant="subtitle2" className="paymentsInfoCardTitle">
                Don't have a tenant API key yet?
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
                to get one. Before saving it here, make sure you've also
                configured your treasury wallet in the IVANA wallet config
                section. Payments can't settle without one.
              </Typography>
            </div>
          </Box>

          {loadingConfig && (
            <div className="paymentsLoading" role="status" aria-live="polite">
              <div className="paymentsLoadingBar" aria-hidden="true">
                <span />
              </div>
              <span className="paymentsLoadingText">
                <span className="paymentsLoadingPulse" aria-hidden="true" />
                Checking your saved payments connection…
              </span>
              {/* First load: a placeholder where the saved-key card will appear. */}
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
              <Button onClick={loadConfig} size="small">
                Try again
              </Button>
            </Alert>
          )}
          {result && (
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
          )}
          {result && result.paymentSetup?.status === "ready" && (
            <section className="paymentsReadyCard" aria-live="polite">
              <div className="paymentsReadyContent">
                <span className="paymentsReadyIcon">
                  <CheckCircleOutlinedIcon />
                </span>
                <div className="paymentsReadyMessage">
                  <strong>Payments are ready</strong>
                  <p>
                    IVANA confirms your tenant configuration and treasury wallet
                    are ready for payments.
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
          )}
          {result && result.paymentSetup?.status === "incomplete" && (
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
              <Button onClick={loadConfig} size="small">
                Refresh status
              </Button>
            </Alert>
          )}
          {result && result.paymentSetup?.status === "invalid_key" && (
            <Alert severity="error" className="paymentsAlert">
              IVANA no longer accepts this saved key. Rotate or issue a new key
              in IVANA, then save it here again.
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
          )}
          {result &&
            !(
              ["ready", "incomplete", "invalid_key"] as (string | undefined)[]
            ).includes(result.paymentSetup?.status) && (
              <Alert severity="info" className="paymentsAlert">
                The key is saved, but WRHSE could not confirm wallet readiness.
                <Button onClick={loadConfig} size="small">
                  Check again
                </Button>
              </Alert>
            )}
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

          <form onSubmit={handleSave} className="paymentsForm" noValidate>
            <label className="paymentsFieldLabel" htmlFor="tenantApiKey">
              {result ? "Rotate to a new key" : "Tenant API key"}
            </label>
            <div className="paymentsFieldRow">
              <input
                id="tenantApiKey"
                className="paymentsFieldInput"
                type={showKey ? "text" : "password"}
                value={tenantApiKey}
                onChange={(e) => setTenantApiKeyInput(e.target.value)}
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
                onClick={() => setShowKey((v) => !v)}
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
              {saving ? (
                <CircularProgress size={20} color="inherit" />
              ) : (
                "Save key"
              )}
            </button>
          </form>
        </Box>
        {EVM_CHECKOUT_ENABLED && (result || loadingConfig) && (
          <Box className="authCard paymentsCard" sx={{ maxWidth: 520 }}>
            <PaymentChains waiting={loadingConfig && !result} />
          </Box>
        )}
      </div>
    </Box>
  );
};

export default AccountPayments;
