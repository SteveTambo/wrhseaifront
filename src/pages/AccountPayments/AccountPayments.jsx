// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import React, { useState } from "react";
import { Box, Typography, Alert, CircularProgress } from "@mui/material";
import KeyOutlinedIcon from "@mui/icons-material/KeyOutlined";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import VisibilityOffOutlinedIcon from "@mui/icons-material/VisibilityOffOutlined";
import CheckCircleOutlinedIcon from "@mui/icons-material/CheckCircleOutlined";
import { setTenantPaymentConfig } from "../../api/tenantConfigApi";
import "../Signup/Signup.scss";
import "./AccountPayments.scss";

// Tenant API keys are generated as crypto.randomBytes(32).toString("base64url")
// on ivanaservertenant (src/utils/secret-crypto.js's generateApiKey) — always
// exactly 43 base64url characters for a 32-byte key today. Deliberately NOT
// checked against that exact length here: if that byte count is ever
// increased for more entropy, an exact-length check would silently reject
// every newly-issued key while old ones kept validating — a confusing
// failure mode to debug later. A minimum length + charset check catches the
// failure modes that actually matter (empty paste, truncated copy, stray
// whitespace, pasting the wrong field's value) without being brittle to a
// future key-strength change.
const MIN_TENANT_API_KEY_LENGTH = 40;
const BASE64URL_RE = /^[A-Za-z0-9_-]+$/;

function validateTenantApiKey(key) {
  if (key.length < MIN_TENANT_API_KEY_LENGTH) {
    return "That doesn't look like a full tenant API key. Check that you copied the whole thing.";
  }
  if (!BASE64URL_RE.test(key)) {
    return "That doesn't look like a tenant API key. It should only contain letters, numbers, - and _.";
  }
  return null;
}

// Only reachable when logged in (see ProtectedRoute in App.jsx). Lets the
// account owner register/rotate the ivanaservertenant API key their
// storefront uses to create payment intents — the same key they already
// use for catalog writes (see the API README). The key itself is typed
// in fresh each time and never stored client-side; only a masked preview
// ever comes back from the API.
//
// No separate "check status" step — saving is the only action. Whether the
// key actually works is on the merchant to verify (e.g. by testing a real
// checkout); this page doesn't call ivanaservertenant just to ask "is this
// right?" before you've even tried using it.
//
// The form stays visible even after a successful save (rather than being
// replaced by the result) — rotating a key is exactly as legitimate a
// reason to be here as registering one for the first time, and hiding the
// form behind an extra click would make that harder for no reason.
const AccountPayments = () => {
  const [tenantApiKey, setTenantApiKeyInput] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [result, setResult] = useState(null); // { tenantSlug, configured, keyPreview, updatedAt }
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  const handleSave = async (e) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    // Trimmed once here, not on every keystroke — a trailing newline/space
    // from a copy-paste is a common source of a silently-wrong key.
    const trimmedKey = tenantApiKey.trim();
    const validationError = validateTenantApiKey(trimmedKey);
    if (validationError) {
      setError(validationError);
      return;
    }

    setSaving(true);
    try {
      const data = await setTenantPaymentConfig({ tenantApiKey: trimmedKey });
      setResult(data);
      setSuccess("Tenant payments API key saved.");
    } catch (err) {
      const message =
        err?.response?.data?.message ||
        "Could not save that tenant API key. Check it's correct and try again.";
      setError(message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Box className="authPage">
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
              Paste the IVANA API key you already use for your product catalog.
              this registers it so your storefront can create payment intents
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

        {result && (
          <div className="paymentsResult">
            <span className="paymentsResultIcon">
              <CheckCircleOutlinedIcon fontSize="small" />
            </span>
            <div className="paymentsResultBody">
              <strong>Payments connected</strong>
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

        <form onSubmit={handleSave} className="paymentsForm">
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
    </Box>
  );
};

export default AccountPayments;
