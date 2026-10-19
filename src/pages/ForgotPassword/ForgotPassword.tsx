import { useState, type FormEvent } from "react";
import { useTranslation } from "../../i18n";
import { Link } from "react-router-dom";
import {
  Box,
  Button,
  TextField,
  Typography,
  Alert,
  CircularProgress,
} from "@mui/material";
import { forgotPassword } from "../../api/authApi";
import { requireEmail } from "../../lib/formValidation";
import "../Signup/Signup.scss";

const ForgotPassword = () => {
  const { t } = useTranslation();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Same message whether or not the email has an account.
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    if (!requireEmail([[t("auth.email"), email, "email"]], 0)) return;
    setLoading(true);
    try {
      await forgotPassword({ email });
      setSubmitted(true);
    } catch (err: unknown) {
      // A network or server failure; unknown emails don't land here.
      const caught = err as {
        response?: { data?: { message?: unknown } };
      };
      const apiMessage = caught?.response?.data?.message;
      const message =
        typeof apiMessage === "string" && apiMessage.trim()
          ? apiMessage
          : t("auth.genericError");
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box className="authPage">
      <Box className="authCard">
        <Typography variant="h5" gutterBottom>
          {t("auth.forgotTitle")}
        </Typography>
        <Typography variant="body2" color="text.secondary" gutterBottom>
          {t("auth.forgotIntro")}
        </Typography>

        {submitted ? (
          <Alert severity="success" sx={{ my: 2 }}>
            {t("auth.forgotSent")}
          </Alert>
        ) : (
          <>
            {error && (
              <Alert severity="error" sx={{ my: 2 }}>
                {error}
              </Alert>
            )}
            <form onSubmit={handleSubmit} noValidate>
              <TextField
                fullWidth
                margin="normal"
                label={t("auth.email")}
                name="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
              <Button
                fullWidth
                type="submit"
                variant="contained"
                sx={{ mt: 2 }}
                disabled={loading}
              >
                {loading ? <CircularProgress size={22} /> : t("auth.sendReset")}
              </Button>
            </form>
          </>
        )}

        <Typography variant="body2" sx={{ mt: 2 }}>
          <Link to="/login">{t("auth.backToLogin")}</Link>
        </Typography>
      </Box>
    </Box>
  );
};

export default ForgotPassword;
