import React, { useState, type ChangeEvent, type FormEvent } from "react";
import {
  resendSignupConfirmation,
  signup,
  confirmEmail,
} from "../../api/authApi";
import { apiErrorCode, apiErrorMessage } from "../../lib/apiErrorMessage";
import { requireEmail } from "../../lib/formValidation";
import { useTranslation } from "../../i18n";
import "./Signup.scss";
import useSignupAvailability from "./useSignupAvailability";
import { SignupConfirmationStep, SignupRegistrationForm } from "./SignupViews";

const Signup = () => {
  const { t } = useTranslation();
  const [form, setForm] = useState({ username: "", email: "", password: "" });
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const { availability, checkingAvailability } = useSignupAvailability(
    form.username,
    form.email,
  );
  const [showPassword, setShowPassword] = useState(false);
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);
  const [pendingSignup, setPendingSignup] = useState(false);
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [resending, setResending] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [resent, setResent] = useState(false);

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    setForm({ ...form, [event.target.name]: event.target.value });
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    if (loading || checkingAvailability.username || checkingAvailability.email)
      return;
    if (
      !requireEmail(
        [
          [t("auth.username"), form.username, "username"],
          [t("auth.email"), form.email, "email"],
          [t("auth.password"), form.password, "password"],
        ],
        1,
      )
    )
      return;
    if (availability.username === false || availability.email === false) {
      setError(t("auth.accountUnavailable"));
      return;
    }
    setLoading(true);
    const submittedForm = { ...form };
    try {
      await signup(submittedForm);
      setSubmittedEmail(submittedForm.email.trim().toLowerCase());
    } catch (err) {
      if (apiErrorCode(err) === "PENDING_SIGNUP_CONFIRMATION_REQUIRED") {
        setPendingSignup(true);
        setSubmittedEmail(submittedForm.email.trim().toLowerCase());
      } else {
        setError(apiErrorMessage(err, t("auth.signupError")));
      }
    } finally {
      setLoading(false);
    }
  };

  const handleConfirm = async (event: FormEvent) => {
    event.preventDefault();
    if (!submittedEmail) return;
    setCodeError(null);
    setConfirming(true);
    try {
      await confirmEmail({ email: submittedEmail, code });
      setConfirmed(true);
    } catch (err) {
      setCodeError(apiErrorMessage(err, t("auth.codeInvalid")));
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
      setCodeError(apiErrorMessage(err, t("auth.resendFailed")));
    } finally {
      setResending(false);
    }
  };

  if (submittedEmail) {
    return (
      <SignupConfirmationStep
        email={submittedEmail}
        pendingSignup={pendingSignup}
        confirmed={confirmed}
        resent={resent}
        code={code}
        setCode={setCode}
        codeError={codeError}
        confirming={confirming}
        resending={resending}
        onConfirm={handleConfirm}
        onResend={handleResend}
        onEdit={() => {
          setSubmittedEmail(null);
          setPendingSignup(false);
          setCode("");
          setCodeError(null);
          setResent(false);
        }}
      />
    );
  }

  return (
    <SignupRegistrationForm
      form={form}
      error={error}
      availability={availability}
      checkingAvailability={checkingAvailability}
      loading={loading}
      showPassword={showPassword}
      onChange={handleChange}
      onTogglePassword={() => setShowPassword((previous) => !previous)}
      onSubmit={handleSubmit}
    />
  );
};

export default Signup;
