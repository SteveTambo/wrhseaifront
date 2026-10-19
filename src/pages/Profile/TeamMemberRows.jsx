import React from "react";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import {
  Box,
  Button,
  CircularProgress,
  Stack,
  Tooltip,
  Typography,
} from "@mui/material";
import DeleteOutlineRounded from "@mui/icons-material/DeleteOutlineRounded";
import { getAvatarGradient, getInitials } from "./profileAvatar";

/** @param {any} props */
export default function TeamMemberRows({
  teamMembers,
  removingId,
  teamFetching,
  handleRemoveTeamMember,
}) {
  const { t } = useTranslation();
  return (
    <>
      {" "}
      <Stack spacing={1}>
        {
          /** @type {any[]} */ (teamMembers).map((member, index) => {
            const isRemoving = removingId === member.id;
            return (
              <Box
                key={member.id}
                className={`teamMemberRow${isRemoving ? " teamMemberRowLeaving" : ""}`}
                sx={{
                  display: "flex",
                  flexDirection: { xs: "column", sm: "row" },
                  justifyContent: "space-between",
                  alignItems: { xs: "flex-start", sm: "center" },
                  gap: { xs: 1.5, sm: 2 },
                  border: "1px solid rgba(17,17,17,0.1)",
                  borderRadius: 1.5,
                  p: 1.25,
                  pr: { xs: 1.25, sm: 1.5 },
                  background: "var(--color-paper)",
                  animationDelay: `${Math.min(index, 8) * 60}ms`,
                }}
              >
                <Box
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    gap: 1.6,
                    minWidth: 0,
                    maxWidth: "100%",
                  }}
                >
                  <Box
                    sx={{
                      width: 40,
                      height: 40,
                      flexShrink: 0,
                      borderRadius: "50%",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      background: getAvatarGradient(
                        member.username || member.email,
                      ),
                      color: "var(--color-paper)",
                      fontWeight: 700,
                      fontSize: "0.8rem",
                      boxShadow: "0 4px 12px rgba(0,0,0,0.14)",
                    }}
                  >
                    {getInitials(member.username)}
                  </Box>
                  <Box sx={{ minWidth: 0 }}>
                    <Typography
                      variant="subtitle1"
                      sx={{
                        fontWeight: 700,
                        letterSpacing: "-0.02em",
                        lineHeight: 1.25,
                        fontSize: "0.9rem",
                      }}
                    >
                      {member.username}
                    </Typography>
                    <Typography
                      variant="body2"
                      sx={{
                        color: "text.secondary",
                        overflowWrap: "anywhere",
                      }}
                    >
                      {member.email}
                    </Typography>
                  </Box>
                </Box>
                <Tooltip title={t("profile.team.removeTooltip")}>
                  <span className="teamRemoveButtonWrap">
                    <Button
                      color="error"
                      variant="outlined"
                      size="small"
                      startIcon={
                        isRemoving ? null : (
                          <DeleteOutlineRounded sx={{ fontSize: 18 }} />
                        )
                      }
                      onClick={() => handleRemoveTeamMember(member.id)}
                      disabled={Boolean(removingId) || teamFetching}
                      sx={{
                        borderRadius: "8px",
                        // Fills .teamRemoveButtonWrap. A fixed px minimum
                        // isn't scaled on desktop like the wrap's max-width,
                        // so it pushed the button out of the card.
                        width: "100%",
                        minWidth: 0,
                        fontWeight: 600,
                        textTransform: "none",
                        transition:
                          "transform 150ms ease, background 150ms ease",
                        "&:hover": {
                          background: "rgba(211,47,47,0.06)",
                          transform: "translateY(-1px)",
                        },
                      }}
                    >
                      {isRemoving ? (
                        <CircularProgress size={16} color="error" />
                      ) : (
                        t("profile.team.remove")
                      )}
                    </Button>
                  </span>
                </Tooltip>
              </Box>
            );
          })
        }
      </Stack>{" "}
    </>
  );
}
