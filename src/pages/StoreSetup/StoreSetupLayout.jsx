import React, { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { Link, NavLink, Outlet } from "react-router-dom";
import { Box, Button, TextField, Typography, Alert, CircularProgress } from "@mui/material";
import { resolveMyTenantSlug, fetchMySavedTenantApiKey } from "../../api/storeApi";
import { StoreSessionProvider } from "./StoreSessionContext";
import "./StoreSetup.scss";

// Gate: nothing under /account/store renders until a tenant API key is
// available. Most merchants reach here having already saved one via
// AccountPayments, so this tries that saved key automatically on load
// (fetchMySavedTenantApiKey, keyed off the apiwrhse login — no re-typing
// needed) before ever falling back to asking for one manually. Once
// resolved, the key + tenantSlug are provided to every nested page via
// context (see StoreSessionContext) instead of each page prompting
// separately.
const StoreSetupLayout = () => {
  const jwt = useSelector((state) => state.auth.jwt);

  const [tenantApiKeyInput, setTenantApiKeyInput] = useState("");
  const [session, setSession] = useState(null); // { tenantApiKey, tenantSlug }
  const [checkingSaved, setCheckingSaved] = useState(true);
  const [noSavedKey, setNoSavedKey] = useState(false);
  const [unlocking, setUnlocking] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    fetchMySavedTenantApiKey(jwt)
      .then(({ tenantApiKey, tenantSlug }) => {
        if (cancelled) return;
        if (tenantApiKey && tenantSlug) {
          setSession({ tenantApiKey, tenantSlug });
        } else {
          setNoSavedKey(true);
        }
      })
      .catch(() => {
        // Fails open into the manual-entry form below, not an error state
        // of its own — this is a convenience lookup, not a requirement.
        if (!cancelled) setNoSavedKey(true);
      })
      .finally(() => {
        if (!cancelled) setCheckingSaved(false);
      });
    return () => {
      cancelled = true;
    };
  }, [jwt]);

  const handleUnlock = async (e) => {
    e.preventDefault();
    const trimmedKey = tenantApiKeyInput.trim();
    if (!trimmedKey) return;

    setUnlocking(true);
    setError(null);
    try {
      const tenantSlug = await resolveMyTenantSlug(trimmedKey);
      setSession({ tenantApiKey: trimmedKey, tenantSlug });
    } catch (err) {
      const raw = err?.response?.data?.error ?? err?.message ?? null;
      const message =
        typeof raw === "string"
          ? raw
          : raw?.message ||
            "Could not verify that tenant API key. Check it's correct and try again.";
      setError(message);
    } finally {
      setUnlocking(false);
    }
  };

  if (checkingSaved) {
    return (
      <Box className="authPage">
        <CircularProgress size={28} />
      </Box>
    );
  }

  if (!session) {
    return (
      <Box className="authPage">
        <Box className="authCard" sx={{ maxWidth: 480 }}>
          <Typography variant="h5" gutterBottom>
            Store setup
          </Typography>

          {noSavedKey && (
            <Alert severity="info" sx={{ my: 2 }}>
              You haven't saved a tenant API key yet — save one once on the{" "}
              <Link to="/account/payments">Payments setup</Link> page and
              Store Setup will open automatically after that. Or paste it
              below just for this visit.
            </Alert>
          )}

          <Typography variant="body2" color="text.secondary" gutterBottom>
            Paste your tenant API key to manage your product catalog.
          </Typography>

          {error && (
            <Alert severity="error" sx={{ my: 2 }}>
              {error}
            </Alert>
          )}

          <form onSubmit={handleUnlock}>
            <TextField
              fullWidth
              margin="normal"
              label="Tenant API key"
              type="password"
              value={tenantApiKeyInput}
              onChange={(e) => setTenantApiKeyInput(e.target.value)}
              required
            />
            <Button
              type="submit"
              variant="contained"
              sx={{ mt: 2 }}
              disabled={unlocking || !tenantApiKeyInput}
            >
              {unlocking ? <CircularProgress size={22} /> : "Continue"}
            </Button>
          </form>
        </Box>
      </Box>
    );
  }

  return (
    <StoreSessionProvider value={session}>
      <div className="storeSetup">
        <div className="storeSetupHeader">
          <div>
            <h1>Store setup</h1>
            <span className="storeSetupTenant">Tenant: {session.tenantSlug}</span>
          </div>
          <button
            type="button"
            className="storeSetupLock"
            onClick={() => setSession(null)}
          >
            Lock
          </button>
        </div>
        <nav className="storeSetupTabs">
          <NavLink to="/account/store/products" end>
            Products
          </NavLink>
          <NavLink to="/account/store/categories">Categories</NavLink>
        </nav>
        <div className="storeSetupContent">
          <Outlet />
        </div>
      </div>
    </StoreSessionProvider>
  );
};

export default StoreSetupLayout;
