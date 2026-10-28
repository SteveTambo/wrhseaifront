import { Alert } from "@mui/material";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import { useOutletContext } from "react-router-dom";
import type { TeamWorkspace } from "../../api/accountApi";
import TeamMemberOtpDialog from "./TeamMemberOtpDialog";
import { TeamManagementTab } from "./TeamManagementTab";
import useProfileTeamManagement from "./useProfileTeamManagement";
import "./Profile.scss";
import "../StoreSetup/StoreSetup.scss";
import "./TeamWorkspaceLayout.scss";

type TeamWorkspaceOutletContext = { workspace: TeamWorkspace };

export default function TeamWorkspaceMyTeams() {
  const { t } = useTranslation();
  const { workspace } = useOutletContext<TeamWorkspaceOutletContext>();

  if (!workspace.isOwner) {
    return (
      <section className="storeSetupPanel teamWorkspaceTeamPanel">
        <header className="storeSetupPanelHeader">
          <h2>{t("profile.team.myTeams")}</h2>
        </header>
        <Alert severity="info">{t("profile.team.ownerOnly")}</Alert>
      </section>
    );
  }

  return <OwnerTeamManagement />;
}

function OwnerTeamManagement() {
  const { t } = useTranslation();
  const { teamProps, teamDialogProps } = useProfileTeamManagement("team");

  return (
    <section className="storeSetupPanel teamWorkspaceTeamPanel">
      <header className="storeSetupPanelHeader">
        <h2>{t("profile.team.myTeams")}</h2>
      </header>
      <TeamManagementTab {...teamProps} />
      <TeamMemberOtpDialog {...teamDialogProps} />
    </section>
  );
}
