// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import React, { useState } from "react";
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
import "../Signup/Signup.scss";

const ForgotPassword = () => {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  // The backend always responds { ok: true } regardless of whether the
  // email belongs to an account (anti-enumeration) — this page shows the
  // exact same message either way, never branching on the actual result.
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await forgotPassword({ email });
      setSubmitted(true);
    } catch (err) {
      // A genuine network/server failure — distinct from "no account with
      // that email", which never reaches this branch.
      const message =
        err?.response?.data?.message ||
        "Something went wrong. Please try again.";
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box className="authPage">
      <Box className="authCard">
        <Typography variant="h5" gutterBottom>
          Forgot your password?
        </Typography>
        <Typography variant="body2" color="text.secondary" gutterBottom>
          Enter the email on your account and we'll send you a link to reset it.
        </Typography>

        {submitted ? (
          <Alert severity="success" sx={{ my: 2 }}>
            If an account exists for that email, a reset link is on its way.
          </Alert>
        ) : (
          <>
            {error && (
              <Alert severity="error" sx={{ my: 2 }}>
                {error}
              </Alert>
            )}
            <form onSubmit={handleSubmit}>
              <TextField
                fullWidth
                margin="normal"
                label="Email"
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
                {loading ? <CircularProgress size={22} /> : "Send reset link"}
              </Button>
            </form>
          </>
        )}

        <Typography variant="body2" sx={{ mt: 2 }}>
          <Link to="/login">Back to log in</Link>
        </Typography>
      </Box>
    </Box>
  );
};

export default ForgotPassword;
