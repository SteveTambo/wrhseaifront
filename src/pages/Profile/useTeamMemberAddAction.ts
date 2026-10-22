import type { MutableRefObject } from "react";
import { addTeamMember } from "../../api/accountApi";
import i18n from "../../i18n";
import "../../i18n/lazy";
import { useAsyncAction } from "../../hooks/useAsyncAction";
import { showToast } from "../../lib/toastStore";
import type { SetState } from "./profileTeamTypes";

interface TeamMemberAddState {
  setTeamMemberUsername: SetState<string>;
  setTeamPage: SetState<number>;
  setTeamProductId: SetState<string>;
  teamRequestRef: MutableRefObject<number>;
  setTeamRefresh: SetState<number>;
  setTeamOtpOpen: SetState<boolean>;
  setTeamOtpCode: SetState<string>;
  setTeamSuccess: SetState<string | null>;
  setTeamError: SetState<string | null>;
}

export default function useTeamMemberAddAction(state: TeamMemberAddState) {
  const {
    setTeamMemberUsername,
    setTeamPage,
    setTeamProductId,
    teamRequestRef,
    setTeamRefresh,
    setTeamOtpOpen,
    setTeamOtpCode,
    setTeamSuccess,
    setTeamError,
  } = state;
  const [runAddTeamMember, teamAddAction] = useAsyncAction(
    async ({ username, code }: { username: string; code: string }) => {
      const member = await addTeamMember(username, code);
      setTeamMemberUsername("");
      setTeamPage(1);
      setTeamProductId("ALL");
      ++teamRequestRef.current;
      setTeamRefresh((value) => value + 1);
      return i18n.t("profileMsg.memberAdded", { username: member.username });
    },
    {
      fallback: i18n.t("profileMsg.addFailed"),
      onSuccess: (message) => {
        setTeamOtpOpen(false);
        setTeamOtpCode("");
        setTeamSuccess(message);
        showToast(message, "success");
      },
      onError: (_, message) => {
        setTeamError(message);
        showToast(message, "error", 5000);
      },
    },
  );
  return { runAddTeamMember, teamAddAction };
}
