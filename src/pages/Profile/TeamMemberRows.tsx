import React from "react";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import { Box, Button, CircularProgress, Stack, Tooltip } from "@mui/material";
import DeleteOutlineRounded from "@mui/icons-material/DeleteOutlineRounded";
import type { TeamManagementProps } from "./profileTeamProps";
import { getInitials } from "./profileAvatar";

type TeamMemberRowsProps = Pick<
  TeamManagementProps,
  "teamMembers" | "removingId" | "teamFetching" | "handleRemoveTeamMember"
>;

// One row per member: initials, name and email on the left, a compact Remove
// on the right. The look lives in Profile.scss (.teamMember*), so every
// member is drawn the same way and the row never stacks on a phone.
export default function TeamMemberRows({
  teamMembers,
  removingId,
  teamFetching,
  handleRemoveTeamMember,
}: TeamMemberRowsProps) {
  const { t } = useTranslation();
  return (
    <Stack spacing={1}>
      {teamMembers.map((member, index) => {
        const isRemoving = removingId === member.id;
        return (
          <Box
            key={member.id}
            className={`teamMemberRow${isRemoving ? " teamMemberRowLeaving" : ""}`}
            style={{ animationDelay: `${Math.min(index, 8) * 60}ms` }}
          >
            <Box className="teamMemberIdentity">
              <Box className="teamMemberAvatar" aria-hidden="true">
                {getInitials(member.username)}
              </Box>
              <Box className="teamMemberText">
                <span className="teamMemberName">{member.username}</span>
                <span className="teamMemberEmail">{member.email}</span>
              </Box>
            </Box>
            <Tooltip title={t("profile.team.removeTooltip")}>
              <span className="teamRemoveButtonWrap">
                <Button
                  className="teamMemberRemove"
                  color="error"
                  variant="outlined"
                  size="small"
                  startIcon={
                    isRemoving ? null : (
                      <DeleteOutlineRounded sx={{ fontSize: 18 }} />
                    )
                  }
                  aria-label={t("profile.team.remove")}
                  onClick={() => handleRemoveTeamMember(member.id)}
                  disabled={Boolean(removingId) || teamFetching}
                >
                  {isRemoving ? (
                    <CircularProgress size={16} color="error" />
                  ) : (
                    <span className="teamMemberRemoveLabel">
                      {t("profile.team.remove")}
                    </span>
                  )}
                </Button>
              </span>
            </Tooltip>
          </Box>
        );
      })}
    </Stack>
  );
}
