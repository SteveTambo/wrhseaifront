import { useState, type ChangeEvent, type FormEvent } from "react";
import { useTranslation } from "../../i18n";
import { useNavigate, useSearchParams, Link } from "react-router-dom";
import { useDispatch } from "react-redux";
import {
  Box,
  Button,
  TextField,
  Typography,
  Alert,
  CircularProgress,
} from "@mui/material";
import { resetPassword } from "../../api/authApi";
import { logout } from "../../redux/authSlice";
import { failValidation, requireFields } from "../../lib/formValidation";
import "../Signup/Signup.scss";

// Opened from the reset email link, which carries ?token=.
const ResetPassword = () => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");

  const [form, setForm] = useState({ password: "", passwordConfirmation: "" });
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const field = event.target.name;
    if (field === "password" || field === "passwordConfirmation") {
      setForm((current) => ({ ...current, [field]: event.target.value }));
    }
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    if (!token) return;

    if (
      !requireFields([
        [t("auth.newPassword"), form.password, "password"],
        [
          t("auth.confirmPassword"),
          form.passwordConfirmation,
          "passwordConfirmation",
        ],
      ])
    )
      return;
    if (form.password !== form.passwordConfirmation) {
      setError(t("auth.passwordsMismatch"));
      failValidation(t("auth.passwordsMismatch"), "passwordConfirmation");
      return;
    }

    setLoading(true);
    try {
      await resetPassword({ token, password: form.password });
      dispatch(logout());
      navigate("/login", {
        replace: true,
        state: { message: t("auth.resetSuccess") },
      });
    } catch (err: unknown) {
      const caught = err as {
        response?: { data?: { message?: unknown } };
      };
      const apiMessage = caught?.response?.data?.message;
      const message =
        typeof apiMessage === "string" && apiMessage.trim()
          ? apiMessage
          : t("auth.resetFailed");
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  if (!token) {
    return (
      <Box className="authPage">
        <Box className="authCard">
          <Typography variant="h5" gutterBottom>
            {t("auth.resetInvalidTitle")}
          </Typography>
          <Alert severity="error" sx={{ my: 2 }}>
            {t("auth.resetMissing")}
          </Alert>
          <Typography variant="body2">
            <Link to="/forgot-password">{t("auth.requestNew")}</Link>
          </Typography>
        </Box>
      </Box>
    );
  }

  return (
    <Box className="authPage">
      <Box className="authCard">
        <Typography variant="h5" gutterBottom>
          {t("auth.newPasswordTitle")}
        </Typography>

        {error && (
          <Alert severity="error" sx={{ my: 2 }}>
            {error}
          </Alert>
        )}

        <form onSubmit={handleSubmit} noValidate>
          <TextField
            fullWidth
            margin="normal"
            label={t("auth.newPassword")}
            name="password"
            type="password"
            value={form.password}
            onChange={handleChange}
            required
          />
          <TextField
            fullWidth
            margin="normal"
            label={t("auth.confirmPassword")}
            name="passwordConfirmation"
            type="password"
            value={form.passwordConfirmation}
            onChange={handleChange}
            required
          />
          <Button
            fullWidth
            type="submit"
            variant="contained"
            sx={{ mt: 2 }}
            disabled={loading}
          >
            {loading ? <CircularProgress size={22} /> : t("auth.resetPassword")}
          </Button>
        </form>

        <Typography variant="body2" sx={{ mt: 2 }}>
          <Link to="/login">{t("auth.backToLogin")}</Link>
        </Typography>
      </Box>
    </Box>
  );
};

export default ResetPassword;
