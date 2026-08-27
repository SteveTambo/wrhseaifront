import React, { useState } from "react";
import {
  Box,
  Button,
  TextField,
  Typography,
  Alert,
  CircularProgress,
} from "@mui/material";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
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
    return "That doesn't look like a full tenant API key — check you copied the whole thing.";
  }
  if (!BASE64URL_RE.test(key)) {
    return "That doesn't look like a tenant API key — it should only contain letters, numbers, - and _.";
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
const AccountPayments = () => {
  const [tenantApiKey, setTenantApiKeyInput] = useState("");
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
      <Box className="authCard" sx={{ maxWidth: 480 }}>
        <Typography variant="h5" gutterBottom>
          Connect your store's payments
        </Typography>
        <Typography variant="body2" color="text.secondary" gutterBottom>
          Paste the IVANA API key you already use for your product catalog.
          This registers it so your storefront can create payment intents
          under your own account.
        </Typography>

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
              <a href="https://ivanabeta.habixgroup.top" target="_blank" rel="noopener noreferrer">
                ivanabeta.habixgroup.top
              </a>{" "}
              to get one. Before saving it here, make sure you've also
              configured your treasury wallet in the IVANA dashboard —
              payments can't settle without one.
            </Typography>
          </div>
        </Box>

        {error && (
          <Alert severity="error" sx={{ my: 2 }}>
            {error}
          </Alert>
        )}
        {success && (
          <Alert severity="success" sx={{ my: 2 }}>
            {success}
          </Alert>
        )}

        <form onSubmit={handleSave}>
          <TextField
            fullWidth
            margin="normal"
            label="Tenant API key"
            type="password"
            value={tenantApiKey}
            onChange={(e) => setTenantApiKeyInput(e.target.value)}
            required
          />
          <Button
            type="submit"
            variant="contained"
            sx={{ mt: 2 }}
            disabled={saving || !tenantApiKey}
          >
            {saving ? <CircularProgress size={22} /> : "Save key"}
          </Button>
        </form>

        {result && (
          <Box sx={{ mt: 3 }}>
            <Typography variant="subtitle2">Saved</Typography>
            <Typography variant="body2">
              Tenant: {result.tenantSlug}
            </Typography>
            {result.keyPreview && (
              <Typography variant="body2">
                Key on file: {result.keyPreview}
              </Typography>
            )}
            {result.updatedAt && (
              <Typography variant="body2">
                Last updated: {new Date(result.updatedAt).toLocaleString()}
              </Typography>
            )}
          </Box>
        )}
      </Box>
    </Box>
  );
};

export default AccountPayments;
