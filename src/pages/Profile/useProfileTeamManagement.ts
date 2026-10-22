import { useCallback, useEffect, useRef, useState } from "react";
import i18n from "../../i18n";
import "../../i18n/lazy";
import { fetchTeamMembersPage, removeTeamMember } from "../../api/accountApi";
import { fetchMyProducts } from "../../api/storeApi";
import { createHandleRemoveTeamMember } from "./profileTeamHandlers";
import { createTeamOtpHandlers } from "./profileOtpHandlers";
import { createTeamManagementProps } from "./profileTeamProps";
import useTeamMemberAddAction from "./useTeamMemberAddAction";
import { apiErrorMessage } from "../../lib/apiErrorMessage";
import type { TeamMember, TeamProduct } from "./profileTeamTypes";

export default function useProfileTeamManagement(activeTab: string) {
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [teamTotalCount, setTeamTotalCount] = useState(0);
  const [teamPage, setTeamPage] = useState(1);
  const [teamProductId, setTeamProductId] = useState("ALL");
  const [teamProducts, setTeamProducts] = useState<TeamProduct[]>([]);
  const [teamMemberUsername, setTeamMemberUsername] = useState("");
  const [teamError, setTeamError] = useState<string | null>(null);
  const [teamSuccess, setTeamSuccess] = useState<string | null>(null);
  const [teamOtpOpen, setTeamOtpOpen] = useState(false);
  const [teamOtpUsername, setTeamOtpUsername] = useState("");
  const [teamOtpCode, setTeamOtpCode] = useState("");
  const [teamOtpSending, setTeamOtpSending] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [teamFetching, setTeamFetching] = useState(false);
  const [teamRefresh, setTeamRefresh] = useState(0);
  const teamRequestRef = useRef(0);
  const invalidateTeamRequests = useCallback(() => {
    ++teamRequestRef.current;
  }, []);
  const teamSelectionRef = useRef("");
  teamSelectionRef.current = `${teamPage}:${teamProductId}`;

  const loadTeamMembers = useCallback(async () => {
    const requestId = ++teamRequestRef.current;
    const selection = `${teamPage}:${teamProductId}`;
    const current = () =>
      requestId === teamRequestRef.current &&
      selection === teamSelectionRef.current;
    setTeamFetching(true);
    setTeamError(null);
    try {
      const result = await fetchTeamMembersPage({
        page: teamPage,
        pageSize: 20,
        productId: teamProductId === "ALL" ? undefined : teamProductId,
      });
      if (!current()) return;
      setTeamMembers(result.members);
      setTeamTotalCount(result.totalCount ?? result.members.length);
    } catch (err) {
      if (!current()) return;
      setTeamError(apiErrorMessage(err, i18n.t("profileMsg.teamLoadFailed")));
    } finally {
      if (current()) setTeamFetching(false);
    }
  }, [teamPage, teamProductId]);

  const { runAddTeamMember, teamAddAction } = useTeamMemberAddAction({
    setTeamMemberUsername,
    setTeamPage,
    setTeamProductId,
    teamRequestRef,
    setTeamRefresh,
    setTeamOtpOpen,
    setTeamOtpCode,
    setTeamSuccess,
    setTeamError,
  });
  const { loading: teamLoading } = teamAddAction;

  useEffect(() => {
    if (activeTab === "team") {
      loadTeamMembers();
      fetchMyProducts()
        .then(setTeamProducts)
        .catch(() => setTeamProducts([]));
    }
    return invalidateTeamRequests;
  }, [activeTab, loadTeamMembers, teamRefresh, invalidateTeamRequests]);

  const {
    handleAddTeamMember,
    closeTeamOtpDialog,
    handleVerifyTeamMemberOtp,
    handleResendTeamMemberOtp,
  } = createTeamOtpHandlers({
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
  });
  const handleRemoveTeamMember = createHandleRemoveTeamMember({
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
  });

  return createTeamManagementProps({
    teamError,
    teamSuccess,
    handleAddTeamMember,
    teamProductId,
    setTeamProductId,
    setTeamPage,
    teamProducts,
    teamMemberUsername,
    setTeamMemberUsername,
    teamLoading,
    teamOtpSending,
    teamMembers,
    removingId,
    handleRemoveTeamMember,
    teamTotalCount,
    teamPage,
    teamFetching,
    teamOtpOpen,
    teamOtpUsername,
    teamOtpCode,
    setTeamOtpCode,
    teamAddAction,
    closeTeamOtpDialog,
    handleVerifyTeamMemberOtp,
    handleResendTeamMemberOtp,
  });
}
