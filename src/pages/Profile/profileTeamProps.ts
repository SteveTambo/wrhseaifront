import type { FormEvent } from "react";
import type {
  SetState,
  TeamAddAction,
  TeamMember,
  TeamProduct,
} from "./profileTeamTypes";

export interface TeamManagementProps {
  teamError: string | null;
  teamSuccess: string | null;
  handleAddTeamMember: (event: FormEvent<HTMLFormElement>) => void;
  teamProductId: string;
  setTeamProductId: SetState<string>;
  setTeamPage: SetState<number>;
  teamProducts: TeamProduct[];
  teamMemberUsername: string;
  setTeamMemberUsername: SetState<string>;
  teamLoading: boolean;
  teamOtpSending: boolean;
  teamMembers: TeamMember[];
  removingId: string | null;
  handleRemoveTeamMember: (teamMemberId: string) => Promise<void>;
  teamTotalCount: number;
  teamPage: number;
  teamFetching: boolean;
}

interface TeamManagementState extends TeamManagementProps {
  teamOtpOpen: boolean;
  teamOtpUsername: string;
  teamOtpCode: string;
  setTeamOtpCode: SetState<string>;
  teamAddAction: TeamAddAction;
  closeTeamOtpDialog: () => void;
  handleVerifyTeamMemberOtp: (event: FormEvent<HTMLFormElement>) => void;
  handleResendTeamMemberOtp: () => Promise<unknown>;
}

export const createTeamManagementProps = (state: TeamManagementState) => {
  const {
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
  } = state;
  const teamProps: TeamManagementProps = {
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
  };
  return {
    teamProps,
    teamDialogProps: {
      open: teamOtpOpen,
      username: teamOtpUsername,
      code: teamOtpCode,
      onCodeChange: setTeamOtpCode,
      verifying: teamLoading,
      sending: teamOtpSending,
      error: teamAddAction.error,
      onClose: closeTeamOtpDialog,
      onSubmit: handleVerifyTeamMemberOtp,
      onResend: handleResendTeamMemberOtp,
    },
  };
};
