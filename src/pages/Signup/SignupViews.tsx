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
type SignupForm = { username: string; email: string; password: string };
type Availability = { username: boolean | null; email: boolean | null };

export function SignupConfirmationStep({
  t,
  email,
  confirmed,
  resent,
  code,
  setCode,
  codeError,
  confirming,
  resending,
  onConfirm,
  onResend,
  onEdit,
}: {
  t: Translate;
  email: string;
  confirmed: boolean;
  resent: boolean;
  code: string;
  setCode: Dispatch<SetStateAction<string>>;
  codeError: string | null;
  confirming: boolean;
  resending: boolean;
  onConfirm: (event: FormEvent) => void;
  onResend: () => void;
  onEdit: () => void;
}) {
  return (
    <Box className="authPage">
      <Box className="authCard">
        <Typography variant="h5" gutterBottom>
          Confirm your email
        </Typography>
        {confirmed ? (
          <>
            <Alert severity="success" sx={{ my: 2 }}>
              Email confirmed. You can now log in.
            </Alert>
            <Box sx={{ display: "flex", justifyContent: "center", mt: 2 }}>
              <Button
                component={Link}
                to="/login"
                variant="contained"
                className="signupLoginButton"
              >
                {t("nav.login")}
              </Button>
            </Box>
          </>
        ) : (
          <>
            <Typography variant="body2" color="text.secondary" gutterBottom>
              We sent a 6-digit code to {email}. Enter it below to finish
              creating your account.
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
            <form onSubmit={onConfirm}>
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
                disabled={confirming || code.length !== 6}
              >
                {confirming ? <CircularProgress size={22} /> : "Confirm"}
              </Button>
            </form>
            <Typography variant="body2" sx={{ mt: 2 }}>
              Didn&apos;t get a code?{" "}
              <button
                type="button"
                className="authTextButton"
                onClick={onResend}
                disabled={resending || confirming}
              >
                Resend code
              </button>
            </Typography>
            <Typography variant="body2" sx={{ mt: 1 }}>
              Wrong email?{" "}
              <button type="button" className="authTextButton" onClick={onEdit}>
                Edit signup details
              </button>
            </Typography>
          </>
        )}
      </Box>
    </Box>
  );
}

export function SignupRegistrationForm({
  t,
  form,
  error,
  availability,
  checkingAvailability,
  loading,
  showPassword,
  onChange,
  onTogglePassword,
  onSubmit,
}: {
  t: Translate;
  form: SignupForm;
  error: string | null;
  availability: Availability;
  checkingAvailability: { username: boolean; email: boolean };
  loading: boolean;
  showPassword: boolean;
  onChange: (event: React.ChangeEvent<HTMLInputElement>) => void;
  onTogglePassword: () => void;
  onSubmit: (event: FormEvent) => void;
}) {
  return (
    <Box className="authPage">
      <Box className="authCard">
        <Typography variant="h5" className="authPageTitle" gutterBottom>
          {t("auth.signupTitle")}
        </Typography>
        <Typography variant="body2" color="text.secondary" gutterBottom>
          {t("auth.signupIntro")}
        </Typography>
        {error && (
          <Alert severity="error" sx={{ my: 2 }}>
            {error}
          </Alert>
        )}
        <form onSubmit={onSubmit} noValidate>
          <TextField
            fullWidth
            margin="normal"
            label={t("auth.username")}
            name="username"
            autoComplete="username"
            value={form.username}
            onChange={onChange}
            error={availability.username === false}
            helperText={
              availability.username === false ? t("auth.usernameTaken") : " "
            }
            required
          />
          <TextField
            fullWidth
            margin="normal"
            label={t("auth.email")}
            name="email"
            autoComplete="email"
            type="email"
            value={form.email}
            onChange={onChange}
            error={availability.email === false}
            helperText={
              availability.email === false ? t("auth.emailTaken") : " "
            }
            required
          />
          <TextField
            fullWidth
            margin="normal"
            label={t("auth.password")}
            name="password"
            autoComplete="new-password"
            type={showPassword ? "text" : "password"}
            value={form.password}
            onChange={onChange}
            required
            slotProps={{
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
          <Button
            fullWidth
            type="submit"
            variant="contained"
            sx={{ mt: 2 }}
            disabled={
              loading ||
              checkingAvailability.username ||
              checkingAvailability.email ||
              availability.username === false ||
              availability.email === false
            }
          >
            {loading ? <CircularProgress size={22} /> : t("nav.signup")}
          </Button>
        </form>
        <Typography variant="body2" sx={{ mt: 2 }}>
          {t("auth.alreadyHaveAccount")}{" "}
          <Link to="/login">{t("nav.login")}</Link>
        </Typography>
      </Box>
    </Box>
  );
}
