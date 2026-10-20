import React, { useEffect, useState } from "react";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import { Trans } from "react-i18next";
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

/** @param {{cooldown:number,sending:boolean,onResend:()=>void}} props */
function OtpResendRow({ cooldown, sending, onResend }) {
  const { t } = useTranslation();
  return (
    <div className="teamOtpResendRow">
      <span>{t("profile.team.otp.noCode")}</span>
      <button
        type="button"
        className="teamOtpResend"
        onClick={onResend}
        disabled={sending || cooldown > 0}
      >
        {sending
          ? t("profile.team.otp.sending")
          : cooldown > 0
            ? t("profile.team.otp.resendIn", { seconds: cooldown })
            : t("profile.team.otp.resend")}
      </button>
    </div>
  );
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
  const { t } = useTranslation();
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
        setNotice(t("profile.team.otp.newCode"));
        setCooldown(RESEND_COOLDOWN_S);
      })
      .catch((/** @type {any} */ err) =>
        setResendError(
          err?.response?.data?.message || t("profile.team.otp.resendFailed"),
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
          <h3 id="teamMemberOtpTitle">{t("profile.team.otp.title")}</h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          disabled={busy}
          aria-label={t("profile.team.otp.close")}
        >
          ×
        </button>
      </div>

      <div className="teamOtpSentTo">
        <MarkEmailReadRounded fontSize="small" />
        <span>
          <Trans
            i18nKey="profile.team.otp.sentTo"
            values={{ email: masked || t("profile.team.otp.yourEmail") }}
            components={{ strong: <strong /> }}
          />
        </span>
      </div>

      <p id="teamMemberOtpLead" className="teamOtpLead">
        <Trans
          i18nKey="profile.team.otp.lead"
          values={{ username }}
          components={{ strong: <strong /> }}
        />
      </p>

      <form onSubmit={onSubmit} className="teamOtpForm" noValidate>
        <label htmlFor="teamOtpCode" className="teamOtpLabel">
          {t("profile.team.otp.code")}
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
            {verifying
              ? t("profile.team.otp.verifying")
              : t("profile.team.otp.verify", { username })}
          </button>
          <button
            type="button"
            className="teamOtpSecondary"
            onClick={onClose}
            disabled={busy}
          >
            {t("profile.team.otp.cancel")}
          </button>
        </div>
      </form>

      <OtpResendRow cooldown={cooldown} sending={sending} onResend={resend} />
    </SharedDialog>
  );
}
