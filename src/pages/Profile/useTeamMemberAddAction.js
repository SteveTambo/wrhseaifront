import { addTeamMember } from "../../api/accountApi";
import i18n from "../../i18n";
import "../../i18n/lazy";
import { useAsyncAction } from "../../hooks/useAsyncAction";
import { showToast } from "../../lib/toastStore";

/** @param {Record<string, any>} state */
export default function useTeamMemberAddAction(state) {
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
    async ({ username, code }) => {
      const member = await addTeamMember(username, code);
      setTeamMemberUsername("");
      setTeamPage(1);
      setTeamProductId("ALL");
      ++teamRequestRef.current;
      setTeamRefresh(
        /** @type {(value: number) => number} */ ((value) => value + 1),
      );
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
