import React from "react";
import { Trans } from "react-i18next";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import { Link } from "react-router-dom";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  MenuItem,
  Select,
  Typography,
  Stack,
  InputAdornment,
  TextField,
} from "@mui/material";
import PersonAddRounded from "@mui/icons-material/PersonAddRounded";
import GroupsRounded from "@mui/icons-material/GroupsRounded";
import PersonOutlineRounded from "@mui/icons-material/PersonOutlineRounded";
import type { TeamManagementProps } from "./profileTeamProps";
import TeamMembersList from "./TeamMembersList";

function TeamIntroduction() {
  return (
    <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
      <Box
        className="teamIntroIcon"
        sx={{
          width: 44,
          height: 44,
          flexShrink: 0,
          borderRadius: "12px",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background:
            "linear-gradient(135deg, var(--color-profile-badge-top), var(--color-ink))",
          boxShadow: "0 8px 20px var(--color-profile-badge-shadow)",
        }}
      >
        <GroupsRounded sx={{ color: "var(--color-paper)", fontSize: 24 }} />
      </Box>
      <Typography
        variant="body1"
        sx={{
          color: "var(--color-profile-text-soft)",
          fontSize: "0.775rem",
          lineHeight: 1.5,
          letterSpacing: "-0.01em",
        }}
      >
        <Trans
          i18nKey="profile.team.intro"
          components={{ assigned: <Link to="/account/team" /> }}
        />
      </Typography>
    </Box>
  );
}

export function TeamManagementTab(props: TeamManagementProps) {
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
    removingId,
  } = props;
  const { t } = useTranslation();
  return (
    <Stack spacing={2} className="teamPanel" sx={{ position: "relative" }}>
      <TeamIntroduction />

      {teamError && <Alert severity="error">{teamError}</Alert>}
      {teamSuccess && <Alert severity="success">{teamSuccess}</Alert>}

      <Box
        component="form"
        onSubmit={handleAddTeamMember}
        className="teamAddCard"
        sx={{
          display: "flex",
          gap: 1.5,
          flexWrap: "wrap",
          alignItems: "stretch",
          p: 1.5,
          borderRadius: 1.5,
          border: "1px solid var(--color-profile-outline)",
          background:
            "linear-gradient(180deg, var(--color-profile-panel-wash), transparent)",
        }}
      >
        <Box className="teamFilterBar">
          <label id="teamProductFilterLabel" htmlFor="teamProductFilter">
            {t("profile.team.productAccess")}
          </label>
          <Select
            id="teamProductFilter"
            labelId="teamProductFilterLabel"
            value={teamProductId}
            disabled={Boolean(removingId)}
            MenuProps={{
              PaperProps: { className: "teamProductAccessMenu" },
            }}
            onChange={(e) => {
              setTeamProductId(e.target.value);
              setTeamPage(1);
            }}
          >
            <MenuItem value="ALL">{t("profile.team.allProducts")}</MenuItem>
            {teamProducts.map((product) => (
              <MenuItem key={product.id} value={String(product.id)}>
                {product.title ||
                  t("profile.team.productFallback", { id: product.id })}
              </MenuItem>
            ))}
          </Select>
        </Box>
        <TextField
          label={t("profile.team.username")}
          value={teamMemberUsername}
          onChange={(e) => setTeamMemberUsername(e.target.value)}
          size="small"
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <PersonOutlineRounded
                  sx={{ color: "var(--color-profile-icon-muted)" }}
                />
              </InputAdornment>
            ),
          }}
          sx={{
            flex: 1,
            minWidth: 220,
            "& .MuiOutlinedInput-root": {
              borderRadius: 2.5,
              background: "var(--color-paper)",
              height: 48,
              fontSize: "0.775rem",
              transition: "all 180ms ease",
              "& fieldset": {
                borderColor: "var(--color-profile-field-border)",
              },
              "&:hover fieldset": {
                borderColor: "var(--color-profile-field-border-hover)",
              },
              "&.Mui-focused fieldset": {
                borderColor: "var(--color-primary)",
                borderWidth: 1.5,
                boxShadow: "0 0 0 4px var(--color-primary-hover)",
              },
            },
            "& .MuiInputLabel-root.Mui-focused": {
              color: "var(--color-primary)",
            },
          }}
        />
        <Button
          type="submit"
          variant="contained"
          startIcon={
            teamLoading ? null : <PersonAddRounded sx={{ fontSize: 20 }} />
          }
          disabled={teamLoading || teamOtpSending || !teamMemberUsername.trim()}
          sx={{
            minWidth: 150,
            height: 48,
            borderRadius: "10px",
            px: 2,
            fontWeight: 700,
            textTransform: "none",
            fontSize: "0.775rem",
          }}
        >
          {teamLoading || teamOtpSending ? (
            <CircularProgress size={18} sx={{ color: "var(--color-paper)" }} />
          ) : (
            t("profile.team.addMember")
          )}
        </Button>
      </Box>

      <TeamMembersList {...props} />
    </Stack>
  );
}
