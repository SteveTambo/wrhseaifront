import React from "react";
import { Link } from "react-router-dom";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Typography,
  Stack,
  InputAdornment,
  TextField,
} from "@mui/material";
import PersonAddRounded from "@mui/icons-material/PersonAddRounded";
import GroupsRounded from "@mui/icons-material/GroupsRounded";
import PersonOutlineRounded from "@mui/icons-material/PersonOutlineRounded";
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
          background: "linear-gradient(135deg, #2b2b2b, var(--color-ink))",
          boxShadow: "0 8px 20px rgba(0,0,0,0.18)",
        }}
      >
        <GroupsRounded sx={{ color: "var(--color-paper)", fontSize: 24 }} />
      </Box>
      <Typography
        variant="body1"
        sx={{
          color: "rgba(17,17,17,0.72)",
          fontSize: "0.9rem",
          lineHeight: 1.5,
          letterSpacing: "-0.01em",
        }}
      >
        Add team members and share products so they can scan the event list you
        assign them. <Link to="/account/team">Open assigned work</Link>
      </Typography>
    </Box>
  );
}

/** @param {any} props */
export function TeamManagementTab(props) {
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
          border: "1px solid rgba(17,17,17,0.1)",
          background:
            "linear-gradient(180deg, rgba(0,0,0,0.02), rgba(0,0,0,0))",
        }}
      >
        <Box className="teamFilterBar">
          <label htmlFor="teamProductFilter">Product access</label>
          <select
            id="teamProductFilter"
            value={teamProductId}
            disabled={Boolean(removingId)}
            onChange={(e) => {
              setTeamProductId(e.target.value);
              setTeamPage(1);
            }}
          >
            <option value="ALL">All products</option>
            {
              /** @type {any[]} */ (teamProducts).map((product) => (
                <option key={product.id} value={product.id}>
                  {product.title || `Product ${product.id}`}
                </option>
              ))
            }
          </select>
        </Box>
        <TextField
          label="Username"
          value={teamMemberUsername}
          onChange={(e) => setTeamMemberUsername(e.target.value)}
          size="small"
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <PersonOutlineRounded sx={{ color: "rgba(17,17,17,0.4)" }} />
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
              fontSize: "0.9rem",
              transition: "all 180ms ease",
              "& fieldset": {
                borderColor: "rgba(17,17,17,0.16)",
              },
              "&:hover fieldset": {
                borderColor: "rgba(17,17,17,0.28)",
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
            fontSize: "0.9rem",
          }}
        >
          {teamLoading || teamOtpSending ? (
            <CircularProgress size={18} sx={{ color: "var(--color-paper)" }} />
          ) : (
            "Add member"
          )}
        </Button>
      </Box>

      <TeamMembersList {...props} />
    </Stack>
  );
}
