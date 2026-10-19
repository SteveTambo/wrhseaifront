import React from "react";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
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
  const { t } = useTranslation();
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
            {t("merchant.storeSetupGates.storeSetup")}
          </Typography>
          {checkSavedFailed ? (
            <Alert severity="warning" sx={{ my: 2 }}>
              {t("merchant.storeSetupGates.couldnTCheckWhetherYou")}{" "}
              <button
                type="button"
                className="onboardingInlineRetry"
                onClick={onRetrySaved}
              >
                {t("merchant.storeSetupGates.tryAgain")}
              </button>
              {t("merchant.storeSetupGates.orHeadToPaymentsSetup")}
            </Alert>
          ) : (
            <Alert severity="info" sx={{ my: 2 }}>
              {t("merchant.storeSetupGates.saveYourTenantApiKey")}{" "}
              <Link to="/account/payments">
                {t("merchant.storeSetupGates.paymentsSetup")}
              </Link>{" "}
              {t("merchant.storeSetupGates.pageAndStoreSetupOpens")}
            </Alert>
          )}
          <Button
            component={Link}
            to="/account/payments"
            variant="contained"
            className="storeSetupAddKeyButton"
            sx={{ mt: 1 }}
          >
            {t("merchant.storeSetupGates.addKey")}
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
            {t("merchant.storeSetupGates.storeSetup")}
          </Typography>
          <Alert severity="error" sx={{ my: 2 }}>
            {onboardingError}{" "}
            {t("merchant.storeSetupGates.thisDeterminesWhetherYouStill")}
          </Alert>
          <Button
            variant="contained"
            onClick={onRetryOnboarding}
            sx={{ mt: 1 }}
          >
            {t("merchant.storeSetupGates.tryAgain")}
          </Button>
        </Box>
      </Box>
    );
  }
  return null;
}

/** @param {any} props */
export function StoreEnforcementDialog(props) {
  const { t } = useTranslation();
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
          <h3>
            {blockedStore
              ? t("merchant.storeSetupGates.storeBlocked")
              : t("merchant.storeSetupGates.storeNotApproved")}
          </h3>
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
            ? t("merchant.storeSetupGates.thisStoreHasBeenBlocked")
            : t("merchant.storeSetupGates.yourStoreWasRejectedAnd")}
        </Typography>
        <div className="rejectedStoreReason">
          <strong>
            {blockedStore
              ? t("merchant.storeSetupGates.reasonFromTheWrhseTeam")
              : t("merchant.storeSetupGates.reasonFromTheReviewTeam")}
          </strong>
          <span>
            {myStore?.reviewNote ||
              t("merchant.storeSetupGates.noReasonWasProvidedPlease")}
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
            {t("merchant.storeSetupGates.contactSupport")}
          </Button>
          <Button className="rejectedStoreDialogButton" component={Link} to="/">
            {t("merchant.storeSetupGates.backToHome")}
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
            {t("merchant.storeSetupGates.switchBackToPrivate")}
          </Button>
        </DialogActions>
      )}
    </Dialog>
  );
}
