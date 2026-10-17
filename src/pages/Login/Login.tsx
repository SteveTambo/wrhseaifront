import React, { useState, type ChangeEvent, type FormEvent } from "react";
import { useDispatch } from "react-redux";
import { useNavigate, useLocation, Link } from "react-router-dom";
import {
  Box,
  Button,
  TextField,
  Typography,
  Alert,
  CircularProgress,
  IconButton,
  InputAdornment,
} from "@mui/material";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import VisibilityOffOutlinedIcon from "@mui/icons-material/VisibilityOffOutlined";
import { login, verifyLoginOtp } from "../../api/authApi";
import { setCredentials } from "../../redux/authSlice";
import { apiErrorMessage } from "../../lib/apiErrorMessage";
import { requireFields } from "../../lib/formValidation";
import { useTranslation } from "../../i18n";
import "../Signup/Signup.scss";
import "./Login.scss";

const Login = () => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  // Set by ProtectedRoute. A merchant whose session ended mid-task (see
  // lib/sessionExpiry.js) goes back to where they were, not to Payments.
  const location = useLocation();

  const [form, setForm] = useState({ identifier: "", password: "" });
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  // A correct password sends a login code; the cookie is set once it's
  // verified. The code is entered inline so login stays in the app.
  const [codeSent, setCodeSent] = useState(false);
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [resent, setResent] = useState(false);
  const [resending, setResending] = useState(false);
  const challengeCredentialsRef = React.useRef<{
    identifier: string;
    password: string;
  } | null>(null);
  const stepGenerationRef = React.useRef(0);

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (loading) return;
    if (
      !requireFields([
        [t("auth.usernameOrEmail"), form.identifier, "identifier"],
        [t("auth.password"), form.password, "password"],
      ])
    )
      return;
    const credentials = {
      identifier: form.identifier.trim().toLowerCase(),
      password: form.password,
    };
    const generation = ++stepGenerationRef.current;
    setError(null);
    setLoading(true);

    try {
      await login(credentials);
      challengeCredentialsRef.current = credentials;
      if (generation !== stepGenerationRef.current) return;
      setCodeSent(true);
    } catch (err) {
      setError(apiErrorMessage(err, t("auth.loginError")));
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async (e: FormEvent) => {
    e.preventDefault();
    if (verifying || resending || code.length !== 6) return;
    const generation = stepGenerationRef.current;
    const identifier = challengeCredentialsRef.current?.identifier;
    if (!identifier) return;
    setCodeError(null);
    setVerifying(true);

    try {
      const user = await verifyLoginOtp({ identifier, code });
      if (generation !== stepGenerationRef.current) return;
      dispatch(setCredentials({ user }));
      const destination = location.state?.from;
      navigate(
        destination
          ? `${destination.pathname}${destination.search || ""}${destination.hash || ""}`
          : "/account/payments",
        { replace: true },
      );
    } catch (err) {
      setCodeError(
        apiErrorMessage(
          err,
          "This code is invalid or has expired. Please request a new one.",
        ),
      );
    } finally {
      setVerifying(false);
    }
  };

  // Links to "#" would navigate, and the new history entry drops
  // location.state.from, so a resend sent the user to Payments afterwards.
  const handleResend = async (e?: { preventDefault(): void }) => {
    e?.preventDefault();
    if (resending || verifying || !challengeCredentialsRef.current) return;
    setCodeError(null);
    setResent(false);
    setResending(true);
    try {
      await login(challengeCredentialsRef.current);
      setResent(true);
      setCode("");
    } catch (err) {
      setCodeError(
        apiErrorMessage(err, "Could not resend the code. Please try again."),
      );
    } finally {
      setResending(false);
    }
  };

  const returnToCredentials = () => {
    ++stepGenerationRef.current;
    challengeCredentialsRef.current = null;
    setCodeSent(false);
    setCode("");
    setCodeError(null);
    setResent(false);
  };

  if (codeSent) {
    return (
      <Box className="loginPage">
        <Box className="loginBrandPanel">
          <Typography className="loginBrandWordmark">WRHSE</Typography>
          <Typography className="loginBrandTagline">
            A global Web3 retail business platform built on Solana. Merchants
            sell ahead, buyers pay directly, and payments settle instantly in
            stablecoins.
          </Typography>
          <Typography className="loginBrandFootnote">
            Powered by IVANA Engine
          </Typography>
        </Box>
        <Box className="loginFormPanel">
          <Box className="authCard">
            <Typography variant="h5" gutterBottom>
              Enter your code
            </Typography>
            <Typography variant="body2" color="text.secondary" gutterBottom>
              We sent a 6-digit code to the email on that account.
            </Typography>

            {resent && (
              <Alert severity="success" sx={{ my: 2 }}>
                A new code is on its way.
              </Alert>
            )}
            {codeError && (
              <Alert severity="error" sx={{ my: 2 }}>
                {codeError}
              </Alert>
            )}

            <form onSubmit={handleVerify}>
              <TextField
                fullWidth
                margin="normal"
                className="authCodeInput"
                label="6-digit code"
                name="code"
                value={code}
                onChange={(e) =>
                  setCode(e.target.value.replace(/\D/g, "").slice(0, 6))
                }
                inputMode="numeric"
                autoComplete="one-time-code"
                slotProps={{ htmlInput: { maxLength: 6 } }}
                required
                // Move focus to the code field when this step appears.
                // eslint-disable-next-line jsx-a11y/no-autofocus
                autoFocus
              />
              <Button
                fullWidth
                type="submit"
                variant="contained"
                sx={{ mt: 2 }}
                disabled={verifying || resending || code.length !== 6}
              >
                {verifying ? <CircularProgress size={22} /> : "Verify"}
              </Button>
            </form>

            <Typography variant="body2" sx={{ mt: 2 }}>
              Didn't get a code?{" "}
              <button
                type="button"
                className="authTextButton"
                onClick={handleResend}
                disabled={resending || verifying}
              >
                Resend code
              </button>
            </Typography>
            <Typography variant="body2" sx={{ mt: 1 }}>
              <Link
                to="/login"
                onClick={(e) => {
                  e.preventDefault();
                  returnToCredentials();
                }}
              >
                Back to log in
              </Link>
            </Typography>
          </Box>
        </Box>
      </Box>
    );
  }

  return (
    <Box className="loginPage">
      <Box className="loginBrandPanel">
        <Typography className="loginBrandWordmark">WRHSE</Typography>
        <Typography className="loginBrandTagline">
          A global Web3 retail business platform built on Solana. Merchants sell
          ahead, buyers pay directly, and payments settle instantly in
          stablecoins.
        </Typography>
        <Typography className="loginBrandFootnote">
          Powered by IVANA Engine
        </Typography>
      </Box>

      <Box className="loginFormPanel">
        <Box className="authCard">
          <Typography variant="h5" className="authPageTitle" gutterBottom>
            {t("auth.loginTitle")}
          </Typography>

          {/* Set by ResetPassword after a successful reset. */}
          {location.state?.message && !error && (
            <Alert severity="success" sx={{ my: 2 }}>
              {location.state.message}
            </Alert>
          )}
          {error && (
            <Alert severity="error" sx={{ my: 2 }}>
              {error}
            </Alert>
          )}

          <form onSubmit={handleSubmit} noValidate>
            <TextField
              fullWidth
              margin="normal"
              label={t("auth.usernameOrEmail")}
              name="identifier"
              autoComplete="username"
              value={form.identifier}
              onChange={handleChange}
              disabled={loading}
              slotProps={{ inputLabel: { shrink: true } }}
              required
            />
            <TextField
              fullWidth
              margin="normal"
              label={t("auth.password")}
              name="password"
              autoComplete="current-password"
              type={showPassword ? "text" : "password"}
              value={form.password}
              onChange={handleChange}
              disabled={loading}
              required
              slotProps={{
                inputLabel: { shrink: true },
                input: {
                  endAdornment: (
                    <InputAdornment position="end">
                      <IconButton
                        onClick={() => setShowPassword((prev) => !prev)}
                        edge="end"
                        tabIndex={-1}
                        aria-label={
                          showPassword
                            ? t("auth.hidePassword")
                            : t("auth.showPassword")
                        }
                      >
                        {showPassword ? (
                          <VisibilityOffOutlinedIcon fontSize="small" />
                        ) : (
                          <VisibilityOutlinedIcon fontSize="small" />
                        )}
                      </IconButton>
                    </InputAdornment>
                  ),
                },
              }}
            />
            <Typography variant="body2" align="right" sx={{ mt: 0.5 }}>
              <Link to="/forgot-password">{t("auth.forgotPassword")}</Link>
            </Typography>
            <Button
              fullWidth
              type="submit"
              variant="contained"
              sx={{ mt: 2 }}
              disabled={loading}
            >
              {loading ? <CircularProgress size={22} /> : t("auth.loginTitle")}
            </Button>
          </form>

          <Typography variant="body2" sx={{ mt: 2 }}>
            {t("auth.needAccount")} <Link to="/signup">{t("nav.signup")}</Link>
          </Typography>
        </Box>
      </Box>
    </Box>
  );
};

export default Login;
