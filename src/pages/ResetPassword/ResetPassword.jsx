import React, { useState } from "react";
import { useDispatch } from "react-redux";
import { useNavigate, useSearchParams, Link } from "react-router-dom";
import {
  Box,
  Button,
  TextField,
  Typography,
  Alert,
  CircularProgress,
} from "@mui/material";
import { resetPassword } from "../../api/authApi";
import { setCredentials } from "../../redux/authSlice";
import "../Signup/Signup.scss";

// Reached via the link in the reset-password email, which always carries
// ?code=<token> — see api/src/index.js's ensurePasswordResetUrl for how
// that link is built server-side.
const ResetPassword = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const code = searchParams.get("code");

  const [form, setForm] = useState({ password: "", passwordConfirmation: "" });
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);

    if (form.password !== form.passwordConfirmation) {
      setError("Passwords don't match.");
      return;
    }

    setLoading(true);
    try {
      const { jwt, user } = await resetPassword({ code, ...form });
      dispatch(setCredentials({ jwt, user }));
      navigate("/account/payments", { replace: true });
    } catch (err) {
      const message =
        err?.response?.data?.error?.message ||
        "This reset link is invalid or has expired. Please request a new one.";
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  if (!code) {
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

        <form onSubmit={handleSubmit}>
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
