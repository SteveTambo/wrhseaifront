import { useState, type ChangeEvent, type FormEvent } from "react";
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
        ["New password", form.password, "password"],
        [
          "Confirm new password",
          form.passwordConfirmation,
          "passwordConfirmation",
        ],
      ])
    )
      return;
    if (form.password !== form.passwordConfirmation) {
      setError("Passwords don't match.");
      failValidation("Passwords don't match.", "passwordConfirmation");
      return;
    }

    setLoading(true);
    try {
      await resetPassword({ token, password: form.password });
      dispatch(logout());
      navigate("/login", {
        replace: true,
        state: { message: "Password reset successfully. You can now sign in." },
      });
    } catch (err: unknown) {
      const caught = err as {
        response?: { data?: { message?: unknown } };
      };
      const apiMessage = caught?.response?.data?.message;
      const message =
        typeof apiMessage === "string" && apiMessage.trim()
          ? apiMessage
          : "This reset link is invalid or has expired. Please request a new one.";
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
            Invalid reset link
          </Typography>
          <Alert severity="error" sx={{ my: 2 }}>
            This link is missing its reset code. Request a new one below.
          </Alert>
          <Typography variant="body2">
            <Link to="/forgot-password">Request a new reset link</Link>
          </Typography>
        </Box>
      </Box>
    );
  }

  return (
    <Box className="authPage">
      <Box className="authCard">
        <Typography variant="h5" gutterBottom>
          Choose a new password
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
            label="New password"
            name="password"
            type="password"
            value={form.password}
            onChange={handleChange}
            required
          />
          <TextField
            fullWidth
            margin="normal"
            label="Confirm new password"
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
            {loading ? <CircularProgress size={22} /> : "Reset password"}
          </Button>
        </form>

        <Typography variant="body2" sx={{ mt: 2 }}>
          <Link to="/login">Back to log in</Link>
        </Typography>
      </Box>
    </Box>
  );
};

export default ResetPassword;
