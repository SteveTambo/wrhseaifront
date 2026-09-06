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
import { signup } from "../../api/authApi";
import "./Signup.scss";

const Signup = () => {
  const [form, setForm] = useState({ username: "", email: "", password: "" });
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  // Sign-up no longer logs the user in directly — it just queues a
  // confirmation email. This flips the card to a "check your email"
  // state instead of navigating away, same pattern as ForgotPassword.
  const [submittedEmail, setSubmittedEmail] = useState(null);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      await signup(form);
      setSubmittedEmail(form.email);
    } catch (err) {
      const message =
        err?.response?.data?.message ||
        "Could not create your account. Please try again.";
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  if (submittedEmail) {
    return (
      <Box className="authPage">
        <Box className="authCard">
          <Typography variant="h5" gutterBottom>
            Confirm your email
          </Typography>
          <Alert severity="success" sx={{ my: 2 }}>
            We sent a confirmation link to {submittedEmail}. Click it to
            finish creating your account, then log in.
          </Alert>
          <Typography variant="body2" sx={{ mt: 2 }}>
            Already confirmed? <Link to="/login">Log in</Link>
          </Typography>
        </Box>
      </Box>
    );
  }

  return (
    <Box className="authPage">
      <Box className="authCard">
        <Typography variant="h5" gutterBottom>
          Create your account
        </Typography>
        <Typography variant="body2" color="text.secondary" gutterBottom>
          Sign up first — you'll add your tenant payments API key once
          you're logged in.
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
            label="Username"
            name="username"
            value={form.username}
            onChange={handleChange}
            required
          />
          <TextField
            fullWidth
            margin="normal"
            label="Email"
            name="email"
            type="email"
            value={form.email}
            onChange={handleChange}
            required
          />
          <TextField
            fullWidth
            margin="normal"
            label="Password"
            name="password"
            type="password"
            value={form.password}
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
