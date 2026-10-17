import React, {
  useEffect,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import { Link } from "react-router-dom";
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
import {
  checkSignupAvailability,
  resendSignupConfirmation,
  signup,
  confirmEmail,
} from "../../api/authApi";
import { apiErrorMessage } from "../../lib/apiErrorMessage";
import { requireEmail } from "../../lib/formValidation";
import "./Signup.scss";

const Signup = () => {
  const [form, setForm] = useState({ username: "", email: "", password: "" });
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [availability, setAvailability] = useState<{
    username: boolean | null;
    email: boolean | null;
  }>({
    username: null,
    email: null,
  });
  const [checkingAvailability, setCheckingAvailability] = useState({
    username: false,
    email: false,
  });
  // Show/hide toggle, as on Login.
  const [showPassword, setShowPassword] = useState(false);
  // Sign-up sends a confirmation code, entered inline like Login's, so the
  // user stays in the app.
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [resending, setResending] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [resent, setResent] = useState(false);

  useEffect(() => {
    const username = form.username.trim().toLowerCase();
    const email = form.email.trim().toLowerCase();
    const usernameReady = /^[a-zA-Z0-9_.]{3,30}$/.test(username);
    const emailReady = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    let cancelled = false;

    setAvailability({ username: null, email: null });
    setCheckingAvailability({ username: usernameReady, email: emailReady });

    if (!usernameReady && !emailReady) {
      return () => {
        cancelled = true;
      };
    }

    const timer = setTimeout(async () => {
      try {
        const [usernameResult, emailResult] = await Promise.all([
          usernameReady
            ? checkSignupAvailability({ username })
            : Promise.resolve(null),
          emailReady
            ? checkSignupAvailability({ email })
            : Promise.resolve(null),
        ]);
        if (!cancelled) {
          setAvailability({
            username: usernameResult ? usernameResult.usernameAvailable : null,
            email: emailResult ? emailResult.emailAvailable : null,
          });
        }
      } catch {
        if (!cancelled) setAvailability({ username: null, email: null });
      } finally {
        if (!cancelled)
          setCheckingAvailability({ username: false, email: false });
      }
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [form.username, form.email]);

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (loading || checkingAvailability.username || checkingAvailability.email)
      return;
    if (
      !requireEmail(
        [
          ["Username", form.username, "username"],
          ["Email", form.email, "email"],
          ["Password", form.password, "password"],
        ],
        1,
      )
    )
      return;
    if (availability.username === false || availability.email === false) {
      setError("Choose a username and email that are not already used.");
      return;
    }
    setLoading(true);

    const submittedForm = { ...form };
    try {
      await signup(submittedForm);
      setSubmittedEmail(submittedForm.email.trim().toLowerCase());
    } catch (err) {
      setError(
        apiErrorMessage(
          err,
          "Could not create your account. Please try again.",
        ),
      );
    } finally {
      setLoading(false);
    }
  };

  const handleConfirm = async (e: FormEvent) => {
    e.preventDefault();
    // The confirm form only renders once an email has been submitted.
    if (!submittedEmail) return;
    setCodeError(null);
    setConfirming(true);

    const email = submittedEmail;
    try {
      await confirmEmail({ email, code });
      setConfirmed(true);
    } catch (err) {
      setCodeError(
        apiErrorMessage(
          err,
          "This code is invalid or has expired. Please request a new one.",
        ),
      );
    } finally {
      setConfirming(false);
    }
  };

  const handleResend = async () => {
    if (resending || confirming || !submittedEmail) return;
    setCodeError(null);
    setResent(false);
    setResending(true);
    try {
      await resendSignupConfirmation(submittedEmail);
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

  if (submittedEmail) {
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
                  Log in
                </Button>
              </Box>
            </>
          ) : (
            <>
              <Typography variant="body2" color="text.secondary" gutterBottom>
                We sent a 6-digit code to {submittedEmail}. Enter it below to
                finish creating your account.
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

              <form onSubmit={handleConfirm}>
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
                  disabled={confirming || code.length !== 6}
                >
                  {confirming ? <CircularProgress size={22} /> : "Confirm"}
                </Button>
              </form>

              <Typography variant="body2" sx={{ mt: 2 }}>
                Didn't get a code?{" "}
                <button
                  type="button"
                  className="authTextButton"
                  onClick={handleResend}
                  disabled={resending || confirming}
                >
                  Resend code
                </button>
              </Typography>
              <Typography variant="body2" sx={{ mt: 1 }}>
                Wrong email?{" "}
                <button
                  type="button"
                  className="authTextButton"
                  onClick={() => {
                    setSubmittedEmail(null);
                    setCode("");
                    setCodeError(null);
                    setResent(false);
                  }}
                >
                  Edit signup details
                </button>
              </Typography>
            </>
          )}
        </Box>
      </Box>
    );
  }

  return (
    <Box className="authPage">
      <Box className="authCard">
        <Typography variant="h5" className="authPageTitle" gutterBottom>
          Create your account
        </Typography>
        <Typography variant="body2" color="text.secondary" gutterBottom>
          Sign up first. You'll add your tenant payments API key once you're
          logged in.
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
            label="Username"
            name="username"
            autoComplete="username"
            value={form.username}
            onChange={handleChange}
            error={availability.username === false}
            helperText={
              availability.username === false
                ? "This username is already used."
                : " "
            }
            required
          />
          <TextField
            fullWidth
            margin="normal"
            label="Email"
            name="email"
            autoComplete="email"
            type="email"
            value={form.email}
            onChange={handleChange}
            error={availability.email === false}
            helperText={
              availability.email === false ? "This email is already used." : " "
            }
            required
          />
          <TextField
            fullWidth
            margin="normal"
            label="Password"
            name="password"
            autoComplete="new-password"
            type={showPassword ? "text" : "password"}
            value={form.password}
            onChange={handleChange}
            required
            slotProps={{
              input: {
                endAdornment: (
                  <InputAdornment position="end">
                    <IconButton
                      onClick={() => setShowPassword((prev) => !prev)}
                      edge="end"
                      tabIndex={-1}
                      aria-label={
                        showPassword ? "Hide password" : "Show password"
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
            {loading ? <CircularProgress size={22} /> : "Sign up"}
          </Button>
        </form>

        <Typography variant="body2" sx={{ mt: 2 }}>
          Already have an account? <Link to="/login">Log in</Link>
        </Typography>
      </Box>
    </Box>
  );
};

export default Signup;
