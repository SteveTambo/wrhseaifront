import React from "react";
import { Link } from "react-router-dom";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Typography,
} from "@mui/material";
import BlockOutlinedIcon from "@mui/icons-material/BlockOutlined";
import HighlightOffOutlinedIcon from "@mui/icons-material/HighlightOffOutlined";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import StorefrontOutlinedIcon from "@mui/icons-material/StorefrontOutlined";

/** @param {any} props */
export function StoreSetupGate(props) {
  const {
    checkingSaved,
    session,
    checkSavedFailed,
    checkingOnboarding,
    onboardingError,
    onRetrySaved,
    onRetryOnboarding,
  } = props;
  if (checkingSaved || (session && checkingOnboarding)) {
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
          {checkSavedFailed ? (
            <Alert severity="warning" sx={{ my: 2 }}>
              Couldn&apos;t check whether you already have a payments key saved.{" "}
              <button
                type="button"
                className="onboardingInlineRetry"
                onClick={onRetrySaved}
              >
                Try again
              </button>
              , or head to Payments setup below.
            </Alert>
          ) : (
            <Alert severity="info" sx={{ my: 2 }}>
              Save your tenant API key once on the{" "}
              <Link to="/account/payments">Payments setup</Link> page and Store
              Setup opens here automatically from then on.
            </Alert>
          )}
          <Button
            component={Link}
            to="/account/payments"
            variant="contained"
            className="storeSetupAddKeyButton"
            sx={{ mt: 1 }}
          >
            Add Key
          </Button>
        </Box>
      </Box>
    );
  }
  if (onboardingError) {
    return (
      <Box className="authPage">
        <Box className="authCard" sx={{ maxWidth: 480 }}>
          <Typography variant="h5" gutterBottom>
            Store setup
          </Typography>
          <Alert severity="error" sx={{ my: 2 }}>
            {onboardingError} This determines whether you still need to finish
            setting up your store — showing your catalog before checking would
            risk skipping that.
          </Alert>
          <Button
            variant="contained"
            onClick={onRetryOnboarding}
            sx={{ mt: 1 }}
          >
            Try again
          </Button>
        </Box>
      </Box>
    );
  }
  return null;
}

/** @param {any} props */
export function StoreEnforcementDialog(props) {
  const {
    rejectedStore,
    blockedStore,
    myStore,
    switchPrivateError,
    switchingPrivate,
    onSwitchPrivate,
    navigate,
  } = props;
  return (
    <Dialog
      open={rejectedStore || blockedStore}
      disableEscapeKeyDown={!blockedStore}
      onClose={() => {
        if (blockedStore) navigate("/");
      }}
      PaperProps={{ className: "reportModal rejectedStoreDialog" }}
      aria-labelledby="store-enforcement-title"
    >
      <DialogTitle id="store-enforcement-title" className="reportModalHeader">
        <div className="reportModalTitle">
          <span className="reportModalIcon">
            {blockedStore ? (
              <BlockOutlinedIcon fontSize="small" />
            ) : (
              <HighlightOffOutlinedIcon fontSize="small" />
            )}
          </span>
          <h3>{blockedStore ? "Store blocked" : "Store not approved"}</h3>
        </div>
      </DialogTitle>
      <DialogContent className="rejectedStoreDialogContent">
        <div className="rejectedStoreGraphic" aria-hidden="true">
          <StorefrontOutlinedIcon className="rejectedStoreGraphicStore" />
          <span className="rejectedStoreGraphicBadge">
            <LockOutlinedIcon />
          </span>
        </div>
        <Typography paragraph>
          {blockedStore
            ? "This store has been blocked by the WRHSE team. Kindly contact support."
            : "Your store was rejected and is not visible to buyers. You must switch it back to private before continuing."}
        </Typography>
        <div className="rejectedStoreReason">
          <strong>
            {blockedStore
              ? "Reason from the WRHSE team"
              : "Reason from the review team"}
          </strong>
          <span>
            {myStore?.reviewNote ||
              "No reason was provided. Please contact support."}
          </span>
        </div>
        {switchPrivateError && (
          <Alert severity="error" className="rejectedStoreError" sx={{ mt: 2 }}>
            {switchPrivateError}
          </Alert>
        )}
      </DialogContent>
      {blockedStore ? (
        <DialogActions className="reportModalButtons rejectedStoreDialogActions">
          <Button
            className="rejectedStoreDialogButton"
            component={Link}
            to="/contact"
          >
            Contact support
          </Button>
          <Button className="rejectedStoreDialogButton" component={Link} to="/">
            Back to home
          </Button>
        </DialogActions>
      ) : (
        <DialogActions className="reportModalButtons rejectedStoreDialogActions">
          <Button
            className="rejectedStoreDialogButton"
            onClick={onSwitchPrivate}
            disabled={switchingPrivate}
            startIcon={switchingPrivate ? <CircularProgress size={16} /> : null}
          >
            Switch back to private
          </Button>
        </DialogActions>
      )}
    </Dialog>
  );
}
