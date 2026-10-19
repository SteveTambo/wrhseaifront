import React, { useCallback, useEffect, useState, type FormEvent } from "react";
import { Box } from "@mui/material";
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
import {
  AccountPaymentsFeedback,
  AccountPaymentsIntro,
  AccountPaymentsStatus,
  TenantPaymentKeyForm,
} from "./AccountPaymentsSections";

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
    return "That doesn't look like a tenant API key. It should only contain letters, numbers, hyphens and underscores.";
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
      <div className="paymentsStack">
        <Box className="authCard paymentsCard" sx={{ maxWidth: 520 }}>
          <AccountPaymentsIntro />
          <AccountPaymentsStatus
            loadingConfig={loadingConfig}
            configError={configError}
            result={result}
            onRefresh={loadConfig}
          />
          <AccountPaymentsFeedback error={error} success={success} />
          <TenantPaymentKeyForm
            result={result}
            tenantApiKey={tenantApiKey}
            setTenantApiKey={setTenantApiKeyInput}
            showKey={showKey}
            setShowKey={setShowKey}
            saving={saving}
            onSave={handleSave}
          />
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
