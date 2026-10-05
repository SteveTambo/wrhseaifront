import React, { useEffect, useState } from "react";
import PersonAddRounded from "@mui/icons-material/PersonAddRounded";
import MarkEmailReadRounded from "@mui/icons-material/MarkEmailReadRounded";
import SharedDialogComponent from "../../components/SharedDialog/SharedDialog";
import "../../components/ReportModal/ReportModal.scss";

// SharedDialog is untyped JS, so TS reads every destructured prop as required.
const SharedDialog = /** @type {import("react").FC<any>} */ (
  SharedDialogComponent
);

// wrhseapi's teamMemberOtpLimiter allows 10 codes per 15 minutes; a short
// wait between resends keeps a merchant well clear of it.
const RESEND_COOLDOWN_S = 30;

/** "bryvvn@gmail.com" -> "b•••@gmail.com", so a shoulder-surfer can't read it. */
export function maskEmail(/** @type {string | undefined} */ email) {
  if (!email || !email.includes("@")) return "";
  const [name, domain] = email.split("@");
  return `${name.slice(0, 1)}•••@${domain}`;
}

/**
 * Confirms adding a team member with the 6-digit code emailed to the store
 * owner (requestTeamMemberOtp). The code expires after 10 minutes.
 *
 * @param {{
 *   open: boolean,
 *   username: string,
 *   ownerEmail?: string,
 *   code: string,
 *   onCodeChange: (code: string) => void,
 *   verifying: boolean,
 *   sending: boolean,
 *   error?: string | null,
 *   onClose: () => void,
 *   onSubmit: (event: React.FormEvent<HTMLFormElement>) => void,
 *   onResend: () => Promise<unknown>,
 * }} props
 */
export default function TeamMemberOtpDialog({
  open,
  username,
  ownerEmail,
  code,
  onCodeChange,
  verifying,
  sending,
  error,
  onClose,
  onSubmit,
  onResend,
}) {
  const [cooldown, setCooldown] = useState(0);
  const [notice, setNotice] = useState("");
  const [resendError, setResendError] = useState("");

  // A code has just been sent whenever the dialog opens.
  useEffect(() => {
    if (!open) return;
    setCooldown(RESEND_COOLDOWN_S);
    setNotice("");
    setResendError("");
  }, [open]);

  useEffect(() => {
    if (!open || cooldown <= 0) return undefined;
    const timer = setTimeout(() => setCooldown((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [open, cooldown]);

  const resend = () => {
    if (sending || cooldown > 0) return;
    setNotice("");
    setResendError("");
    onResend()
      .then(() => {
        setNotice("New code sent. Use the latest one.");
        setCooldown(RESEND_COOLDOWN_S);
      })
      .catch((/** @type {any} */ err) =>
        setResendError(
          err?.response?.data?.message ||
            "Couldn't send a new code. Please try again.",
        ),
      );
  };

  const busy = verifying || sending;
  const masked = maskEmail(ownerEmail);
  const shownError = resendError || error;

  return (
    <SharedDialog
      open={open}
      busy={busy}
      onClose={onClose}
      aria-labelledby="teamMemberOtpTitle"
      aria-describedby="teamMemberOtpLead"
      slotProps={{ paper: { className: "reportModal teamOtpModal" } }}
    >
      <div className="reportModalHeader">
        <div className="reportModalTitle">
          <span className="reportModalIcon reportModalIcon--neutral">
            <PersonAddRounded fontSize="small" />
          </span>
          <h3 id="teamMemberOtpTitle">Confirm new team member</h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          disabled={busy}
          aria-label="Close"
        >
          ×
        </button>
      </div>

      <div className="teamOtpSentTo">
        <MarkEmailReadRounded fontSize="small" />
        <span>
          Code sent to <strong>{masked || "your email"}</strong>
        </span>
      </div>

      <p id="teamMemberOtpLead" className="teamOtpLead">
        Enter it to add <strong>{username}</strong> to your team. It expires in
        10 minutes.
      </p>

      <form onSubmit={onSubmit} className="teamOtpForm" noValidate>
        <label htmlFor="teamOtpCode" className="teamOtpLabel">
          6-digit code
        </label>
        <input
          id="teamOtpCode"
          className="teamOtpCodeInput"
          value={code}
          onChange={(e) =>
            onCodeChange(e.target.value.replace(/\D/g, "").slice(0, 6))
          }
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          placeholder="••••••"
          aria-invalid={Boolean(error) || undefined}
          // Move focus to the code field when the dialog appears.
          // eslint-disable-next-line jsx-a11y/no-autofocus
          autoFocus
          disabled={verifying}
        />

        <div className="teamOtpMessages" aria-live="polite">
          {shownError && (
            <p className="teamOtpError" role="alert">
              {shownError}
            </p>
          )}
          {!shownError && notice && <p className="teamOtpNotice">{notice}</p>}
        </div>

        <div className="teamOtpButtons">
          <button
            type="submit"
            className="teamOtpPrimary"
            disabled={verifying || code.length !== 6}
          >
            {verifying ? "Verifying…" : `Verify and add ${username}`}
          </button>
          <button
            type="button"
            className="teamOtpSecondary"
            onClick={onClose}
            disabled={busy}
          >
            Cancel
          </button>
        </div>
      </form>

      <div className="teamOtpResendRow">
        <span>Didn&apos;t get it?</span>
        <button
          type="button"
          className="teamOtpResend"
          onClick={resend}
          disabled={sending || cooldown > 0}
        >
          {sending
            ? "Sending…"
            : cooldown > 0
              ? `Resend code in ${cooldown}s`
              : "Resend code"}
        </button>
      </div>
    </SharedDialog>
  );
}
