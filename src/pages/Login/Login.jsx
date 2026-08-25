import React, { useState } from "react";
import { useDispatch } from "react-redux";
import { useNavigate, useLocation, Link } from "react-router-dom";
import {
  Box,
  Button,
  TextField,
  Typography,
  Alert,
  CircularProgress,
} from "@mui/material";
import { login } from "../../api/authApi";
import { setCredentials } from "../../redux/authSlice";
import "../Signup/Signup.scss";
import "./Login.scss";

const Login = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();

  const [form, setForm] = useState({ identifier: "", password: "" });
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const { jwt, user } = await login(form);
      dispatch(setCredentials({ jwt, user }));
      const redirectTo = location.state?.from?.pathname || "/account/payments";
      navigate(redirectTo, { replace: true });
    } catch (err) {
      const message =
        err?.response?.data?.error?.message ||
        "Could not log in. Check your username/email and password.";
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box className="loginPage">
      <Box className="loginBrandPanel">
        <Typography className="loginBrandWordmark">WRHSE</Typography>
        <Typography className="loginBrandTagline">
          An exclusive giveaway pop-up marketplace built on Solana — shop
          drops from independent artists and brands, paid for in USDC (or
          $HBX).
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
              type="password"
              value={form.password}
              onChange={handleChange}
              required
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
