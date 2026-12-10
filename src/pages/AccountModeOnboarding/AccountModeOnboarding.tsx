import { useState } from "react";
import { Alert, Box, Button, Typography } from "@mui/material";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate, useSearchParams } from "react-router-dom";
import { updateAccountMode, type AccountMode } from "../../api/authApi";
import { apiErrorMessage } from "../../lib/apiErrorMessage";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import { refreshCredentials, selectCurrentUser } from "../../redux/authSlice";
import "../Signup/Signup.scss";

export default function AccountModeOnboarding() {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const currentUser = useSelector(selectCurrentUser);
  const [saving, setSaving] = useState<AccountMode | null>(null);
  const [error, setError] = useState("");
  const businessIntent = searchParams.get("intent") === "business";

  async function choose(accountMode: AccountMode) {
    if (!currentUser || saving) return;
    setSaving(accountMode);
    setError("");
    try {
      const user = await updateAccountMode(accountMode);
      dispatch(refreshCredentials({ user, expectedUserId: currentUser.id }));
      navigate(
        accountMode === "BUSINESS" ? "/account/store" : "/account/profile",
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
        <Typography variant="overline">{t("accountMode.eyebrow")}</Typography>
        <Typography variant="h4" className="authPageTitle" gutterBottom>
          {businessIntent
            ? t("accountMode.businessTitle")
            : t("accountMode.title")}
        </Typography>
        <Typography color="text.secondary" sx={{ mb: 3 }}>
          {businessIntent
            ? t("accountMode.businessIntro")
            : t("accountMode.intro")}
        </Typography>
        {error && (
          <Alert severity="error" role="alert" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}
        <Box sx={{ display: "grid", gap: 2 }}>
          <Box className="accountModeChoice">
            <Typography variant="h6">
              {t("accountMode.consumerTitle")}
            </Typography>
            <Typography color="text.secondary" sx={{ mb: 2 }}>
              {t("accountMode.consumerDescription")}
            </Typography>
            <Button
              variant={
                currentUser?.accountMode === "CONSUMER"
                  ? "outlined"
                  : "contained"
              }
              onClick={() => choose("CONSUMER")}
              disabled={saving !== null}
            >
              {saving === "CONSUMER"
                ? t("accountMode.saving")
                : t("accountMode.continueShopping")}
            </Button>
          </Box>
          <Box className="accountModeChoice">
            <Typography variant="h6">
              {t("accountMode.businessTitle")}
            </Typography>
            <Typography color="text.secondary" sx={{ mb: 2 }}>
              {t("accountMode.businessDescription")}
            </Typography>
            <Button
              variant={
                currentUser?.accountMode === "BUSINESS"
                  ? "outlined"
                  : "contained"
              }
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
