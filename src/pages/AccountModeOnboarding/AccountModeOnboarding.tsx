import { useState } from "react";
import { Alert, Box, Button, Typography } from "@mui/material";
import { useDispatch, useSelector } from "react-redux";
import { Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { updateAccountMode, type AccountMode } from "../../api/authApi";
import { apiErrorMessage } from "../../lib/apiErrorMessage";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import { refreshCredentials, selectCurrentUser } from "../../redux/authSlice";
import "../Signup/Signup.scss";
import "./AccountModeOnboarding.scss";

export default function AccountModeOnboarding() {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const currentUser = useSelector(selectCurrentUser);
  const [saving, setSaving] = useState<AccountMode | null>(null);
  const [error, setError] = useState("");
  const businessIntent = searchParams.get("intent") === "business";

  if (currentUser?.accountMode === "CONSUMER") {
    return <Navigate to="/account/customer" replace />;
  }
  if (currentUser?.accountMode === "BUSINESS") {
    return <Navigate to="/account/store" replace />;
  }

  async function choose(accountMode: AccountMode) {
    if (!currentUser || saving) return;
    setSaving(accountMode);
    setError("");
    try {
      const user = await updateAccountMode(accountMode);
      dispatch(refreshCredentials({ user, expectedUserId: currentUser.id }));
      navigate(
        accountMode === "BUSINESS" ? "/account/store" : "/account/customer",
        { replace: true },
      );
    } catch (err) {
      setError(apiErrorMessage(err, t("accountMode.saveFailed")));
    } finally {
      setSaving(null);
    }
  }

  return (
    <Box className="authPage">
      <Box className="authCard accountModeCard">
        <Box component="header" className="accountModeHeader">
          <Typography variant="overline">{t("accountMode.eyebrow")}</Typography>
          <Typography variant="h4" className="authPageTitle" gutterBottom>
            {businessIntent
              ? t("accountMode.businessTitle")
              : t("accountMode.title")}
          </Typography>
          <Typography color="text.secondary" className="accountModeIntro">
            {businessIntent
              ? t("accountMode.businessIntro")
              : t("accountMode.intro")}
          </Typography>
        </Box>
        {error && (
          <Alert severity="error" role="alert" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}
        <Box className="accountModeChoices">
          <Box
            component="section"
            className="accountModeChoice"
            aria-labelledby="accountModeConsumerTitle"
          >
            <Box className="accountModeChoiceCopy">
              <Typography
                variant="h6"
                id="accountModeConsumerTitle"
                className="accountModeChoiceTitle"
              >
                {t("accountMode.consumerTitle")}
              </Typography>
              <Typography
                color="text.secondary"
                className="accountModeChoiceDescription"
              >
                {t("accountMode.consumerDescription")}
              </Typography>
            </Box>
            <Button
              variant="contained"
              onClick={() => choose("CONSUMER")}
              disabled={saving !== null}
            >
              {saving === "CONSUMER"
                ? t("accountMode.saving")
                : t("accountMode.continueShopping")}
            </Button>
          </Box>
          <Box
            component="section"
            className="accountModeChoice"
            aria-labelledby="accountModeBusinessTitle"
          >
            <Box className="accountModeChoiceCopy">
              <Typography
                variant="h6"
                id="accountModeBusinessTitle"
                className="accountModeChoiceTitle"
              >
                {t("accountMode.businessTitle")}
              </Typography>
              <Typography
                color="text.secondary"
                className="accountModeChoiceDescription"
              >
                {t("accountMode.businessDescription")}
              </Typography>
            </Box>
            <Button
              variant="contained"
              onClick={() => choose("BUSINESS")}
              disabled={saving !== null}
            >
              {saving === "BUSINESS"
                ? t("accountMode.saving")
                : t("accountMode.continueBusiness")}
            </Button>
          </Box>
        </Box>
      </Box>
    </Box>
  );
}
