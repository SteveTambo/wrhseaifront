import { requestTeamMemberOtp } from "../../api/accountApi";
import i18n from "../../i18n";
import "../../i18n/lazy";
import { showToast } from "../../lib/toastStore";

/** @param {Record<string, any>} state */
export const createTeamOtpHandlers = (state) => {
  const {
    teamMemberUsername,
    teamOtpSending,
    teamLoading,
    teamOtpUsername,
    teamOtpCode,
    setTeamOtpSending,
    setTeamError,
    setTeamSuccess,
    setTeamOtpOpen,
    setTeamOtpUsername,
    setTeamOtpCode,
    teamAddAction,
    runAddTeamMember,
  } = state;
  /** @param {import("react").FormEvent<HTMLFormElement>} event */
  const handleAddTeamMember = (event) => {
    event.preventDefault();
    const username = teamMemberUsername.trim();
    if (!username || teamOtpSending) return;
    setTeamError(null);
    setTeamSuccess(null);
    teamAddAction.reset();
    setTeamOtpSending(true);
    requestTeamMemberOtp(username)
      .then(() => {
        setTeamOtpUsername(username);
        setTeamOtpCode("");
        setTeamOtpOpen(true);
      })
      .catch((err) => {
        const error = /** @type {any} */ (err);
        const message =
          error?.response?.data?.message || i18n.t("profileMsg.otpFailed");
        setTeamError(message);
        showToast(message, "error", 5000);
      })
      .finally(() => setTeamOtpSending(false));
  };
  const closeTeamOtpDialog = () => {
    if (teamLoading || teamOtpSending) return;
    setTeamOtpOpen(false);
    setTeamOtpCode("");
    teamAddAction.reset();
  };
  /** @param {import("react").FormEvent<HTMLFormElement>} event */
  const handleVerifyTeamMemberOtp = (event) => {
    event.preventDefault();
    if (teamOtpCode.length !== 6) return;
    runAddTeamMember({ username: teamOtpUsername, code: teamOtpCode });
  };
  const handleResendTeamMemberOtp = () => {
    teamAddAction.reset();
    setTeamOtpSending(true);
    return requestTeamMemberOtp(teamOtpUsername).finally(() =>
      setTeamOtpSending(false),
    );
  };
  return {
    handleAddTeamMember,
    closeTeamOtpDialog,
    handleVerifyTeamMemberOtp,
    handleResendTeamMemberOtp,
    runAddTeamMember,
  };
};
