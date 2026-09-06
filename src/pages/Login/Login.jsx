import React, { useState } from "react";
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
import { login } from "../../api/authApi";
import "../Signup/Signup.scss";
import "./Login.scss";

const Login = () => {
  const [form, setForm] = useState({ identifier: "", password: "" });
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  // A correct password no longer logs the user in directly — it only
  // triggers a magic-link email. This flips the card to a "check your
  // email" state; actual login now completes on /magic-login.
  const [linkSent, setLinkSent] = useState(false);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      await login(form);
      setLinkSent(true);
    } catch (err) {
      const message =
        err?.response?.data?.message ||
        "Could not log in. Check your username/email and password.";
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  if (linkSent) {
    return (
      <Box className="loginPage">
        <Box className="loginBrandPanel">
          <Typography className="loginBrandWordmark">WRHSE</Typography>
          <Typography className="loginBrandTagline">
            A Web3 pop-up marketplace built on Solana. Open a pop-up store, sell
            across Fashion, Merchandise, Accessories and Events, and close it
            when you&apos;re done — paid in USDC (or $HBX).
          </Typography>
          <Typography className="loginBrandFootnote">
            Powered by IVANA Engine
          </Typography>
        </Box>
        <Box className="loginFormPanel">
          <Box className="authCard">
            <Typography variant="h5" gutterBottom>
              Check your email
            </Typography>
            <Alert severity="success" sx={{ my: 2 }}>
              We sent a login link to the email on that account. Click it to
              finish signing in.
            </Alert>
            <Typography variant="body2" sx={{ mt: 2 }}>
              <Link to="/login" onClick={() => setLinkSent(false)}>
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
          A Web3 pop-up marketplace built on Solana. Open a pop-up store, sell
          across Fashion, Merchandise, Accessories and Events, and close it
          when you&apos;re done — paid in USDC (or $HBX).
        </Typography>
        <Typography className="loginBrandFootnote">
          Powered by IVANA Engine
        </Typography>
      </Box>

      <Box className="loginFormPanel">
        <Box className="authCard">
          <Typography variant="h5" gutterBottom>
            Log in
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
              label="Username or email"
              name="identifier"
              value={form.identifier}
              onChange={handleChange}
              required
            />
            <TextField
              fullWidth
              margin="normal"
              label="Password"
              name="password"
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
                        aria-label={showPassword ? "Hide password" : "Show password"}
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
              <Link to="/forgot-password">Forgot your password?</Link>
            </Typography>
            <Button
              fullWidth
              type="submit"
              variant="contained"
              sx={{ mt: 2 }}
              disabled={loading}
            >
              {loading ? <CircularProgress size={22} /> : "Log in"}
            </Button>
          </form>

          <Typography variant="body2" sx={{ mt: 2 }}>
            Need an account? <Link to="/signup">Sign up</Link>
          </Typography>
        </Box>
      </Box>
    </Box>
  );
};

export default Login;
