import type { FormEvent } from "react";
import { requestTeamMemberOtp } from "../../api/accountApi";
import i18n from "../../i18n";
import "../../i18n/lazy";
import { showToast } from "../../lib/toastStore";
import { apiErrorMessage } from "../../lib/apiErrorMessage";
import type {
  RunAddTeamMember,
  SetState,
  TeamAddAction,
} from "./profileTeamTypes";

interface TeamOtpState {
  teamMemberUsername: string;
  teamOtpSending: boolean;
  teamLoading: boolean;
  teamOtpUsername: string;
  teamOtpCode: string;
  setTeamOtpSending: SetState<boolean>;
  setTeamError: SetState<string | null>;
  setTeamSuccess: SetState<string | null>;
  setTeamOtpOpen: SetState<boolean>;
  setTeamOtpUsername: SetState<string>;
  setTeamOtpCode: SetState<string>;
  teamAddAction: TeamAddAction;
  runAddTeamMember: RunAddTeamMember;
}

export const createTeamOtpHandlers = (state: TeamOtpState) => {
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
  const handleAddTeamMember = (event: FormEvent<HTMLFormElement>) => {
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
      .catch((err: unknown) => {
        const message = apiErrorMessage(err, i18n.t("profileMsg.otpFailed"));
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
  const handleVerifyTeamMemberOtp = (event: FormEvent<HTMLFormElement>) => {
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
