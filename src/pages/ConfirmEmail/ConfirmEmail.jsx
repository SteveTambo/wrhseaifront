import React, { useEffect, useRef, useState } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { Box, Typography, Alert, CircularProgress } from "@mui/material";
import { confirmEmail } from "../../api/authApi";
import "../Signup/Signup.scss";

// Reached via the link register() emails, which always carries
// ?token=<token> — see wrhseapi/lib/clientUrl.js + controllers/
// auth.controller.js for how that link is built server-side. Consumes
// the token on mount rather than behind a form, since there's nothing
// else for the visitor to submit.
const ConfirmEmail = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");

  const [status, setStatus] = useState("pending"); // pending | success | error
  const [message, setMessage] = useState(null);
  // StrictMode double-invokes effects in dev — without this guard a
  // single-use token would get consumed by the first run and the second
  // run would show a false "invalid or expired" error.
  const requested = useRef(false);

  useEffect(() => {
    if (!token || requested.current) return;
    requested.current = true;

    confirmEmail({ token })
      .then((data) => {
        setStatus("success");
        setMessage(data?.message || "Email confirmed. You can now log in.");
      })
      .catch((err) => {
        setStatus("error");
        setMessage(
          err?.response?.data?.message ||
            "This confirmation link is invalid or has expired. Please sign up again.",
        );
      });
  }, [token]);

  if (!token) {
    return (
      <Box className="authPage">
        <Box className="authCard">
          <Typography variant="h5" gutterBottom>
            Invalid confirmation link
          </Typography>
          <Alert severity="error" sx={{ my: 2 }}>
            This link is missing its confirmation code.
          </Alert>
          <Typography variant="body2">
            <Link to="/signup">Sign up again</Link>
          </Typography>
        </Box>
      </Box>
    );
  }

  return (
    <Box className="authPage">
      <Box className="authCard">
        <Typography variant="h5" gutterBottom>
          Confirming your email
        </Typography>

        {status === "pending" && (
          <Box sx={{ display: "flex", justifyContent: "center", my: 3 }}>
            <CircularProgress size={28} />
          </Box>
        )}

        {status === "success" && (
          <Alert severity="success" sx={{ my: 2 }}>
            {message}
          </Alert>
        )}

        {status === "error" && (
          <Alert severity="error" sx={{ my: 2 }}>
            {message}
          </Alert>
        )}

        <Typography variant="body2" sx={{ mt: 2 }}>
          <Link to="/login">Back to log in</Link>
        </Typography>
      </Box>
    </Box>
  );
};

export default ConfirmEmail;
