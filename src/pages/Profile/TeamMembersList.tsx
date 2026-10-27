import React from "react";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import { Box, Typography } from "@mui/material";
import GroupsRounded from "@mui/icons-material/GroupsRounded";
import ListPager from "../StoreSetup/ListPager";
import type { TeamManagementProps } from "./profileTeamProps";
import TeamMemberRows from "./TeamMemberRows";

type TeamMembersListProps = Pick<
  TeamManagementProps,
  | "teamMembers"
  | "removingId"
  | "teamFetching"
  | "handleRemoveTeamMember"
  | "teamTotalCount"
  | "teamPage"
  | "setTeamPage"
>;

export default function TeamMembersList({
  teamMembers,
  removingId,
  teamFetching,
  handleRemoveTeamMember,
  teamTotalCount,
  teamPage,
  setTeamPage,
}: TeamMembersListProps) {
  const { t } = useTranslation();
  return (
    <>
      {" "}
      <Box>
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            gap: 1.2,
            mb: 1.5,
          }}
        >
          <Typography
            variant="h5"
            className="profileUndergroundHeading"
            sx={{
              fontWeight: 800,
              letterSpacing: "-0.03em",
              fontSize: "1.25rem",
            }}
          >
            {t("profile.team.members")}
          </Typography>
        </Box>

        {teamMembers.length === 0 ? (
          <Box
            className="teamEmptyState"
            sx={{
              textAlign: "center",
              py: 4,
              px: 3,
              borderRadius: 1.5,
              border: "1.5px dashed var(--color-profile-field-border)",
              background: "var(--color-profile-shadow-faint)",
            }}
          >
            <Box
              className="teamEmptyIcon"
              sx={{
                width: 48,
                height: 48,
                mx: "auto",
                mb: 1.5,
                borderRadius: "50%",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                background: "var(--color-surface-soft)",
              }}
            >
              <GroupsRounded
                sx={{ color: "var(--color-ink-muted)", fontSize: 24 }}
              />
            </Box>
            <Typography
              variant="subtitle1"
              sx={{ fontWeight: 700, mb: 0.5, fontSize: "0.775rem" }}
            >
              {t("profile.team.noMembers")}
            </Typography>
            <Typography variant="body2" sx={{ color: "text.secondary" }}>
              {t("profile.team.addAbove")}
            </Typography>
          </Box>
        ) : (
          <TeamMemberRows
            {...{
              teamMembers,
              removingId,
              teamFetching,
              handleRemoveTeamMember,
            }}
          />
        )}
        <ListPager
          page={teamPage}
          pageSize={20}
          totalCount={teamTotalCount}
          disabled={teamFetching || Boolean(removingId)}
          noun="team member"
          onChange={setTeamPage}
          className="teamMembersPager"
          summaryIcon={
            <GroupsRounded aria-hidden="true" sx={{ fontSize: 18 }} />
          }
        />
      </Box>
    </>
  );
}
