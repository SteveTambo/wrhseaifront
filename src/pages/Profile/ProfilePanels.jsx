// @ts-nocheck
import React from "react";
import { Link } from "react-router-dom";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Divider,
  TextField,
  Typography,
  Stack,
  Chip,
  InputAdornment,
  Tooltip,
} from "@mui/material";
import PersonAddRounded from "@mui/icons-material/PersonAddRounded";
import GroupsRounded from "@mui/icons-material/GroupsRounded";
import PersonOutlineRounded from "@mui/icons-material/PersonOutlineRounded";
import DeleteOutlineRounded from "@mui/icons-material/DeleteOutlineRounded";
import ListPager from "../StoreSetup/ListPager";
import { getAvatarGradient, getInitials } from "./profileAvatar";

export function AccountSettingsTab({
  profileForm,
  handleProfileSubmit,
  handleProfileChange,
  emailChangeRequest,
  profileAction,
  passwordAction,
  passwordForm,
  handlePasswordSubmit,
  handlePasswordChange,
  setDeleteOpen,
}) {
  return (
    <Box className="teamPanel accountPanel">
      <form onSubmit={handleProfileSubmit} noValidate>
        <TextField
          fullWidth
          margin="dense"
          label="Username"
          name="username"
          value={profileForm.username}
          onChange={handleProfileChange}
          required
        />
        <TextField
          fullWidth
          margin="dense"
          label="Email"
          name="email"
          type="email"
          value={profileForm.email}
          InputProps={{ readOnly: true }}
          helperText="Login codes are sent here. To change it, send us a request. We confirm with this address first, so nobody who gets into your account can move it."
        />
        <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", mt: 1.5 }}>
          <Button
            type="submit"
            variant="contained"
            disabled={profileAction.loading}
          >
            {profileAction.loading ? (
              <CircularProgress size={22} />
            ) : (
              "Save changes"
            )}
          </Button>
          <Button
            component={Link}
            to="/contact"
            state={emailChangeRequest}
            variant="outlined"
          >
            Request an email change
          </Button>
        </Box>
      </form>

      <Divider sx={{ my: 3 }} />

      <Typography variant="h6" gutterBottom sx={{ fontSize: "1rem" }}>
        Change password
      </Typography>

      {passwordAction.error && (
        <Alert severity="error" sx={{ my: 2 }}>
          {passwordAction.error}
        </Alert>
      )}
      {passwordAction.success && (
        <Alert severity="success" sx={{ my: 2 }}>
          {passwordAction.success}
        </Alert>
      )}

      <form onSubmit={handlePasswordSubmit} noValidate>
        <TextField
          fullWidth
          margin="normal"
          label="Current password"
          name="currentPassword"
          type="password"
          value={passwordForm.currentPassword}
          onChange={handlePasswordChange}
          required
        />
        <TextField
          fullWidth
          margin="normal"
          label="New password"
          name="password"
          type="password"
          value={passwordForm.password}
          onChange={handlePasswordChange}
          required
        />
        <TextField
          fullWidth
          margin="normal"
          label="Confirm new password"
          name="passwordConfirmation"
          type="password"
          value={passwordForm.passwordConfirmation}
          onChange={handlePasswordChange}
          required
        />
        <Button
          type="submit"
          variant="outlined"
          sx={{ mt: 2 }}
          disabled={passwordAction.loading}
        >
          {passwordAction.loading ? (
            <CircularProgress size={22} />
          ) : (
            "Update password"
          )}
        </Button>
      </form>

      <Divider sx={{ my: 3 }} />

      <Typography variant="h6" gutterBottom sx={{ fontSize: "1rem" }}>
        Delete account
      </Typography>
      <Typography variant="body2" sx={{ color: "text.secondary", mb: 2 }}>
        Permanently deletes your login, your store with its products,
        categories, orders and tickets, your saved payments key, and every
        message and record that names you, keeping only an anonymous record that
        stops repeat rewards. This can't be undone. Download any receipts or
        order details you need first.
      </Typography>
      <Button
        variant="outlined"
        color="error"
        onClick={() => setDeleteOpen(true)}
      >
        Delete my account
      </Button>
    </Box>
  );
}

export function TeamManagementTab({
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
}) {
  return (
    <Stack spacing={2} className="teamPanel" sx={{ position: "relative" }}>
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
          Add team members and share products so they can scan the event list
          you assign them. <Link to="/account/team">Open assigned work</Link>
        </Typography>
      </Box>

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
            {teamProducts.map((product) => (
              <option key={product.id} value={product.id}>
                {product.title || `Product ${product.id}`}
              </option>
            ))}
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

      <Box>
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            gap: 1.2,
            mb: 2,
          }}
        >
          <Typography
            variant="h5"
            sx={{
              fontWeight: 800,
              letterSpacing: "-0.03em",
              fontSize: "1.25rem",
            }}
          >
            Team members
          </Typography>
          <Chip
            label={teamMembers.length}
            size="small"
            sx={{
              fontWeight: 700,
              background: "rgba(17,17,17,0.06)",
              color: "rgba(17,17,17,0.75)",
            }}
          />
        </Box>

        {teamMembers.length === 0 ? (
          <Box
            className="teamEmptyState"
            sx={{
              textAlign: "center",
              py: 4,
              px: 3,
              borderRadius: 1.5,
              border: "1.5px dashed rgba(17,17,17,0.16)",
              background: "rgba(17,17,17,0.015)",
            }}
          >
            <Box
              className="teamIntroIcon"
              sx={{
                width: 48,
                height: 48,
                mx: "auto",
                mb: 1.5,
                borderRadius: "50%",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                background: "rgba(17,17,17,0.06)",
              }}
            >
              <GroupsRounded
                sx={{ color: "rgba(17,17,17,0.4)", fontSize: 24 }}
              />
            </Box>
            <Typography
              variant="subtitle1"
              sx={{ fontWeight: 700, mb: 0.5, fontSize: "0.9rem" }}
            >
              No team members yet
            </Typography>
            <Typography variant="body2" sx={{ color: "text.secondary" }}>
              Add someone above to let them scan the event list you assign them.
            </Typography>
          </Box>
        ) : (
          <Stack spacing={1}>
            {teamMembers.map((member, index) => {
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
                  <Tooltip title="Remove from team">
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
                          "Remove"
                        )}
                      </Button>
                    </span>
                  </Tooltip>
                </Box>
              );
            })}
          </Stack>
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
    </Stack>
  );
}
