import { showToast } from "../../lib/toastStore";
import i18n from "../../i18n";
import "../../i18n/lazy";

/** @param {any} deps @returns {(teamMemberId: any) => Promise<void>} */
export const createHandleRemoveTeamMember = (deps) => async (teamMemberId) => {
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
    setTeamMembers(
      /** @type {(prev: any[]) => any[]} */ (
        (prev) => prev.filter((member) => member.id !== teamMemberId)
      ),
    );
    const nextTotal = Math.max(0, teamTotalCount - 1);
    setTeamTotalCount(nextTotal);
    setTeamPage(
      /** @type {(page: number) => number} */ (
        (page) => Math.min(page, Math.max(1, Math.ceil(nextTotal / 20)))
      ),
    );
    setTeamRefresh(
      /** @type {(value: number) => number} */ ((value) => value + 1),
    );
    setRemovingId(null);
  } catch (err) {
    setRemovingId(null);
    /** @type {any} */ const error = err;
    const message =
      error?.response?.data?.message || i18n.t("profileMsg.removeFailed");
    setTeamError(message);
    showToast(message, "error", 5000);
  }
};
