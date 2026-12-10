import React, { useState, type ChangeEvent, type FormEvent } from "react";
import { useDispatch } from "react-redux";
import { useNavigate, useLocation } from "react-router-dom";
import { login, verifyLoginOtp } from "../../api/authApi";
import { setCredentials } from "../../redux/authSlice";
import { apiErrorMessage } from "../../lib/apiErrorMessage";
import { requireFields } from "../../lib/formValidation";
import { useTranslation } from "../../i18n";
import "../Signup/Signup.scss";
import "./Login.scss";
import { LoginCredentialsForm, LoginOtpStep } from "./LoginViews";

function returnPathFrom(value: unknown, fallback: string): string {
  let pathname: unknown;
  let search: unknown;
  let hash: unknown;

  if (typeof value === "string") {
    pathname = value;
  } else if (value && typeof value === "object") {
    ({ pathname, search, hash } = value as {
      pathname?: unknown;
      search?: unknown;
      hash?: unknown;
    });
  }

  if (
    typeof pathname !== "string" ||
    !pathname.startsWith("/") ||
    pathname.startsWith("//") ||
    pathname === "/login" ||
    pathname.startsWith("/login/")
  ) {
    return fallback;
  }

  return `${pathname}${typeof search === "string" && search.startsWith("?") ? search : ""}${typeof hash === "string" && hash.startsWith("#") ? hash : ""}`;
}

const Login = () => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  // Set by ProtectedRoute. A merchant whose session ended mid-task (see
  // lib/sessionExpiry.js) goes back to where they were, not to Payments.
  const location = useLocation();

  const [form, setForm] = useState({ identifier: "", password: "" });
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  // A correct password sends a login code; the cookie is set once it's
  // verified. The code is entered inline so login stays in the app.
  const [codeSent, setCodeSent] = useState(false);
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [resent, setResent] = useState(false);
  const [resending, setResending] = useState(false);
  const challengeCredentialsRef = React.useRef<{
    identifier: string;
    password: string;
  } | null>(null);
  const stepGenerationRef = React.useRef(0);

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (loading) return;
    if (
      !requireFields([
        [t("auth.usernameOrEmail"), form.identifier, "identifier"],
        [t("auth.password"), form.password, "password"],
      ])
    )
      return;
    const credentials = {
      identifier: form.identifier.trim().toLowerCase(),
      password: form.password,
    };
    const generation = ++stepGenerationRef.current;
    setError(null);
    setLoading(true);

    try {
      await login(credentials);
      challengeCredentialsRef.current = credentials;
      if (generation !== stepGenerationRef.current) return;
      setCodeSent(true);
    } catch (err) {
      setError(apiErrorMessage(err, t("auth.loginError")));
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async (e: FormEvent) => {
    e.preventDefault();
    if (verifying || resending || code.length !== 6) return;
    const generation = stepGenerationRef.current;
    const identifier = challengeCredentialsRef.current?.identifier;
    if (!identifier) return;
    setCodeError(null);
    setVerifying(true);

    try {
      const user = await verifyLoginOtp({ identifier, code });
      if (generation !== stepGenerationRef.current) return;
      dispatch(setCredentials({ user }));
      const destination =
        user.accountMode === null
          ? "/account/onboarding"
          : returnPathFrom(
              location.state?.from,
              user.accountMode === "CONSUMER"
                ? "/account/profile"
                : "/account/payments",
            );
      navigate(destination, { replace: true });
    } catch (err) {
      setCodeError(apiErrorMessage(err, t("auth.codeInvalid")));
    } finally {
      setVerifying(false);
    }
  };

  // Links to "#" would navigate, and the new history entry drops
  // location.state.from, so a resend sent the user to Payments afterwards.
  const handleResend = async (e?: { preventDefault(): void }) => {
    e?.preventDefault();
    if (resending || verifying || !challengeCredentialsRef.current) return;
    setCodeError(null);
    setResent(false);
    setResending(true);
    try {
      await login(challengeCredentialsRef.current);
      setResent(true);
      setCode("");
    } catch (err) {
      setCodeError(apiErrorMessage(err, t("auth.resendFailed")));
    } finally {
      setResending(false);
    }
  };

  const returnToCredentials = () => {
    ++stepGenerationRef.current;
    challengeCredentialsRef.current = null;
    setCodeSent(false);
    setCode("");
    setCodeError(null);
    setResent(false);
  };

  if (codeSent) {
    return (
      <LoginOtpStep
        code={code}
        setCode={setCode}
        codeError={codeError}
        resent={resent}
        verifying={verifying}
        resending={resending}
        onVerify={handleVerify}
        onResend={() => void handleResend()}
        onBack={returnToCredentials}
      />
    );
  }

  return (
    <LoginCredentialsForm
      form={form}
      error={error}
      loading={loading}
      showPassword={showPassword}
      message={location.state?.message}
      onChange={handleChange}
      onTogglePassword={() => setShowPassword((previous) => !previous)}
      onSubmit={handleSubmit}
    />
  );
};

export default Login;
