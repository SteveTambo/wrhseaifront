import type { MutableRefObject } from "react";
import type { removeTeamMember as removeTeamMemberApi } from "../../api/accountApi";
import { showToast } from "../../lib/toastStore";
import { apiErrorMessage } from "../../lib/apiErrorMessage";
import i18n from "../../i18n";
import "../../i18n/lazy";
import type { SetState, TeamMember } from "./profileTeamTypes";

interface RemoveTeamMemberDeps {
  removingId: string | null;
  teamFetching: boolean;
  setTeamError: SetState<string | null>;
  setTeamSuccess: SetState<string | null>;
  setRemovingId: SetState<string | null>;
  removeTeamMember: typeof removeTeamMemberApi;
  teamRequestRef: MutableRefObject<number>;
  setTeamMembers: SetState<TeamMember[]>;
  teamTotalCount: number;
  setTeamTotalCount: SetState<number>;
  setTeamPage: SetState<number>;
  setTeamRefresh: SetState<number>;
}

export const createHandleRemoveTeamMember =
  (deps: RemoveTeamMemberDeps) =>
  async (teamMemberId: string): Promise<void> => {
    const {
      removingId,
      teamFetching,
      setTeamError,
      setTeamSuccess,
      setRemovingId,
      removeTeamMember,
      teamRequestRef,
      setTeamMembers,
      teamTotalCount,
      setTeamTotalCount,
      setTeamPage,
      setTeamRefresh,
    } = deps;
    if (removingId || teamFetching) return;
    setTeamError(null);
    setTeamSuccess(null);
    setRemovingId(teamMemberId);
    try {
      await removeTeamMember(teamMemberId);
      const message = i18n.t("profileMsg.memberRemoved");
      setTeamSuccess(message);
      showToast(message, "success");
      ++teamRequestRef.current;
      setTeamMembers((prev) =>
        prev.filter((member) => member.id !== teamMemberId),
      );
      const nextTotal = Math.max(0, teamTotalCount - 1);
      setTeamTotalCount(nextTotal);
      setTeamPage((page) =>
        Math.min(page, Math.max(1, Math.ceil(nextTotal / 20))),
      );
      setTeamRefresh((value) => value + 1);
      setRemovingId(null);
    } catch (err) {
      setRemovingId(null);
      const message = apiErrorMessage(err, i18n.t("profileMsg.removeFailed"));
      setTeamError(message);
      showToast(message, "error", 5000);
    }
  };
