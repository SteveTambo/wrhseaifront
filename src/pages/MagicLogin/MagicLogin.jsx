import React, { useEffect, useRef, useState } from "react";
import { useDispatch } from "react-redux";
import { useSearchParams, useNavigate, Link } from "react-router-dom";
import { Box, Typography, Alert, CircularProgress } from "@mui/material";
import { verifyLoginToken } from "../../api/authApi";
import { setCredentials } from "../../redux/authSlice";
import "../Signup/Signup.scss";

// Reached via the link login() emails, which always carries
// ?token=<token>. This is the only place a session actually starts now
// — see wrhseapi/controllers/auth.controller.js's verifyLogin. Consumes
// the token on mount, same pattern as ConfirmEmail.
const MagicLogin = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");

  const [status, setStatus] = useState("pending"); // pending | error
  const [message, setMessage] = useState(null);
  // StrictMode double-invokes effects in dev — without this guard a
  // single-use token would get consumed by the first run and the second
  // run would show a false "invalid or expired" error.
  const requested = useRef(false);

  useEffect(() => {
    if (!token || requested.current) return;
    requested.current = true;

    verifyLoginToken({ token })
      .then((user) => {
        dispatch(setCredentials({ user }));
        navigate("/account/payments", { replace: true });
      })
      .catch((err) => {
        setStatus("error");
        setMessage(
          err?.response?.data?.message ||
            "This login link is invalid or has expired. Please log in again.",
        );
      });
  }, [token, dispatch, navigate]);

  if (!token) {
    return (
      <Box className="authPage">
        <Box className="authCard">
          <Typography variant="h5" gutterBottom>
            Invalid login link
          </Typography>
          <Alert severity="error" sx={{ my: 2 }}>
            This link is missing its login code.
          </Alert>
          <Typography variant="body2">
            <Link to="/login">Back to log in</Link>
          </Typography>
        </Box>
      </Box>
    );
  }

  return (
    <Box className="authPage">
      <Box className="authCard">
        <Typography variant="h5" gutterBottom>
          Logging you in
        </Typography>

        {status === "pending" && (
          <Box sx={{ display: "flex", justifyContent: "center", my: 3 }}>
            <CircularProgress size={28} />
          </Box>
        )}

        {status === "error" && (
          <>
            <Alert severity="error" sx={{ my: 2 }}>
              {message}
            </Alert>
            <Typography variant="body2" sx={{ mt: 2 }}>
              <Link to="/login">Back to log in</Link>
            </Typography>
          </>
        )}
      </Box>
    </Box>
  );
};

export default MagicLogin;
