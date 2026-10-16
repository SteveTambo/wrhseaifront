import { addTeamMember } from "../../api/accountApi";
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
      return `${member.username} added to your team.`;
    },
    {
      fallback: "Could not add that team member.",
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
