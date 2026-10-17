import type { Dispatch, FormEvent, SetStateAction } from "react";
import { Link } from "react-router-dom";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  IconButton,
  InputAdornment,
  TextField,
  Typography,
} from "@mui/material";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import VisibilityOffOutlinedIcon from "@mui/icons-material/VisibilityOffOutlined";
import type { useTranslation } from "../../i18n";

type Translate = ReturnType<typeof useTranslation>["t"];

export function LoginOtpStep({
  code,
  setCode,
  codeError,
  resent,
  verifying,
  resending,
  onVerify,
  onResend,
  onBack,
}: {
  code: string;
  setCode: Dispatch<SetStateAction<string>>;
  codeError: string | null;
  resent: boolean;
  verifying: boolean;
  resending: boolean;
  onVerify: (event: FormEvent) => void;
  onResend: () => void;
  onBack: () => void;
}) {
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
          <form onSubmit={onVerify}>
            <TextField
              fullWidth
              margin="normal"
              className="authCodeInput"
              label="6-digit code"
              name="code"
              value={code}
              onChange={(event) =>
                setCode(event.target.value.replace(/\D/g, "").slice(0, 6))
              }
              inputMode="numeric"
              autoComplete="one-time-code"
              slotProps={{ htmlInput: { maxLength: 6 } }}
              required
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
            Didn&apos;t get a code?{" "}
            <button
              type="button"
              className="authTextButton"
              onClick={onResend}
              disabled={resending || verifying}
            >
              Resend code
            </button>
          </Typography>
          <Typography variant="body2" sx={{ mt: 1 }}>
            <Link
              to="/login"
              onClick={(event) => {
                event.preventDefault();
                onBack();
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

export function LoginCredentialsForm({
  t,
  form,
  error,
  loading,
  showPassword,
  message,
  onChange,
  onTogglePassword,
  onSubmit,
}: {
  t: Translate;
  form: { identifier: string; password: string };
  error: string | null;
  loading: boolean;
  showPassword: boolean;
  message?: string;
  onChange: (event: React.ChangeEvent<HTMLInputElement>) => void;
  onTogglePassword: () => void;
  onSubmit: (event: FormEvent) => void;
}) {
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
          {message && !error && (
            <Alert severity="success" sx={{ my: 2 }}>
              {message}
            </Alert>
          )}
          {error && (
            <Alert severity="error" sx={{ my: 2 }}>
              {error}
            </Alert>
          )}
          <form onSubmit={onSubmit} noValidate>
            <TextField
              fullWidth
              margin="normal"
              label={t("auth.usernameOrEmail")}
              name="identifier"
              autoComplete="username"
              value={form.identifier}
              onChange={onChange}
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
              onChange={onChange}
              disabled={loading}
              required
              slotProps={{
                inputLabel: { shrink: true },
                input: {
                  endAdornment: (
                    <InputAdornment position="end">
                      <IconButton
                        onClick={onTogglePassword}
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
}
