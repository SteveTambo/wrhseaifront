import React, { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  Box,
  Button,
  TextField,
  Typography,
  Alert,
  CircularProgress,
  Divider,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogContentText,
  DialogActions,
  Tabs,
  Tab,
  Stack,
  Chip,
  InputAdornment,
  Tooltip,
} from "@mui/material";
import PersonAddRounded from "@mui/icons-material/PersonAddRounded";
import GroupsRounded from "@mui/icons-material/GroupsRounded";
import PersonOutlineRounded from "@mui/icons-material/PersonOutlineRounded";
import DeleteOutlineRounded from "@mui/icons-material/DeleteOutlineRounded";
import {
  fetchAccount,
  updateAccount,
  changePassword,
  deleteAccount,
  fetchTeamMembers,
  addTeamMember,
  removeTeamMember,
} from "../../api/accountApi";
import { setCredentials, logout } from "../../redux/authSlice";
import "../Signup/Signup.scss";
import "./Profile.scss";
import { showToast } from "../../lib/toastStore";

// Deterministic per-member avatar colour so the same person always gets
// the same gradient across sessions, instead of a random one on every
// render — a stable visual anchor makes the list easier to scan.
const AVATAR_GRADIENTS = [
  ["#ff8a65", "#e64a19"],
  ["#7c4dff", "#5e35b1"],
  ["#26c6da", "#00838f"],
  ["#66bb6a", "#2e7d32"],
  ["#ffca28", "#f57c00"],
  ["#ec407a", "#ad1457"],
  ["#42a5f5", "#1565c0"],
];

const getAvatarGradient = (seed = "") => {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = seed.charCodeAt(i) + ((hash << 5) - hash);
  }
  const [from, to] = AVATAR_GRADIENTS[Math.abs(hash) % AVATAR_GRADIENTS.length];
  return `linear-gradient(135deg, ${from}, ${to})`;
};

const getInitials = (name = "") => {
  const trimmed = name.trim();
  if (!trimmed) return "?";
  const parts = trimmed.split(/[\s._-]+/).filter(Boolean);
  const initials =
    parts.length > 1
      ? `${parts[0][0]}${parts[1][0]}`
      : trimmed.slice(0, 2);
  return initials.toUpperCase();
};

// Typing the word is deliberate friction. This action destroys the
// merchant's storefront along with the login, and a dialog whose only
// control is a red button is one mis-tap away from doing that.
const DELETE_CONFIRMATION_WORD = "DELETE";

// General account settings — username and password; the email is shown but
// changes only on request. Distinct from AccountPayments, which is only
// about the ivanaservertenant tenant payments API key.
const Profile = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const currentUser = useSelector((state) => state.auth.user);

  const [profileForm, setProfileForm] = useState({ username: "", email: "" });
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState(null);
  const [profileSuccess, setProfileSuccess] = useState(null);

  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    password: "",
    passwordConfirmation: "",
  });
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [passwordError, setPasswordError] = useState(null);
  const [passwordSuccess, setPasswordSuccess] = useState(null);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteConfirmWord, setDeleteConfirmWord] = useState("");
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState(null);

  const [activeTab, setActiveTab] = useState(
    searchParams.get("tab") === "team" ? "team" : "account",
  );
  const [teamMembers, setTeamMembers] = useState([]);
  const [teamMemberUsername, setTeamMemberUsername] = useState("");
  const [teamLoading, setTeamLoading] = useState(false);
  const [teamError, setTeamError] = useState(null);
  const [teamSuccess, setTeamSuccess] = useState(null);
  // Id of the row currently playing its exit animation. Kept separate from
  // teamMembers so the row can animate out before it's actually removed
  // from the list, instead of just vanishing.
  const [removingId, setRemovingId] = useState(null);

  const loadTeamMembers = async () => {
    try {
      const members = await fetchTeamMembers();
      setTeamMembers(Array.isArray(members) ? members : []);
    } catch (err) {
      setTeamError(err?.response?.data?.message || "Could not load your team.");
    }
  };

  useEffect(() => {
    const requestedTab = searchParams.get("tab");
    const nextTab = requestedTab === "team" ? "team" : "account";
    if (activeTab !== nextTab) {
      setActiveTab(nextTab);
    }
  }, [searchParams, activeTab]);

  useEffect(() => {
    if (activeTab === "team") {
      loadTeamMembers();
    }
  }, [activeTab]);

  // Seed the form from the freshest copy of the account rather than
  // whatever's cached in redux from login time — the user may have
  // updated their profile from another session/device since.
  useEffect(() => {
    let cancelled = false;
    fetchAccount()
      .then((data) => {
        if (cancelled) return;
        setProfileForm({ username: data.username, email: data.email });
        // Refresh the cached copy too. redux-persist holds whatever shape
        // the user had at their last login, so a field added since then
        // (isAdmin, which decides whether the Store review nav appears)
        // would otherwise stay missing until they logged out and back in.
        dispatch(setCredentials({ user: data }));
      })
      .catch(() => {
        // Fall back silently to whatever redux already has (set below via
        // currentUser) — nothing actionable to show the user here.
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (currentUser && !profileForm.username && !profileForm.email) {
      setProfileForm({
        username: currentUser.username,
        email: currentUser.email,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser]);

  const handleProfileChange = (e) => {
    setProfileForm({ ...profileForm, [e.target.name]: e.target.value });
  };

  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    setProfileError(null);
    setProfileSuccess(null);
    setProfileLoading(true);
    try {
      const updated = await updateAccount({ username: profileForm.username });
      dispatch(setCredentials({ user: { ...currentUser, ...updated } }));
      setProfileSuccess("Profile updated.");
    } catch (err) {
      const message =
        err?.response?.data?.message ||
        "Could not update your profile. Please try again.";
      setProfileError(message);
    } finally {
      setProfileLoading(false);
    }
  };

  const handlePasswordChange = (e) => {
    setPasswordForm({ ...passwordForm, [e.target.name]: e.target.value });
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setPasswordError(null);
    setPasswordSuccess(null);

    if (passwordForm.password !== passwordForm.passwordConfirmation) {
      setPasswordError("New password and confirmation don't match.");
      return;
    }

    setPasswordLoading(true);
    try {
      await changePassword({
        currentPassword: passwordForm.currentPassword,
        password: passwordForm.password,
      });
      setPasswordSuccess(
        "Password updated. You've been signed out on your other devices.",
      );
      setPasswordForm({
        currentPassword: "",
        password: "",
        passwordConfirmation: "",
      });
    } catch (err) {
      const message =
        err?.response?.data?.message ||
        "Could not change your password. Please try again.";
      setPasswordError(message);
    } finally {
      setPasswordLoading(false);
    }
  };

  // An account can't change its own email: every login code goes there, so
  // anyone holding a session and the password could otherwise move the
  // account to an inbox they own. The owner asks instead, and an admin
  // confirms with the current address before changing it. This opens the
  // Contact page with that request already drafted.
  const emailChangeRequest = {
    prefill: {
      name: profileForm.username,
      email: profileForm.email,
      message:
        `Please change the email on my WRHSE account (username: ${profileForm.username}) ` +
        `from ${profileForm.email} to: `,
    },
  };

  const closeDeleteDialog = () => {
    if (deleteLoading) return; // mid-request: the account may already be gone
    setDeleteOpen(false);
    setDeletePassword("");
    setDeleteConfirmWord("");
    setDeleteError(null);
  };

  const handleDeleteAccount = async () => {
    setDeleteError(null);
    setDeleteLoading(true);
    try {
      await deleteAccount({ password: deletePassword });
      // The server has already cleared the auth cookie, so there's no
      // logoutRequest() to make — only the client's own copy of the
      // session is left to drop. Navigate before clearing, or
      // ProtectedRoute unmounts this component mid-update and the redirect
      // never runs.
      navigate("/", { replace: true });
      dispatch(logout());
    } catch (err) {
      setDeleteError(
        err?.response?.data?.message ||
          "Could not delete your account. Please try again.",
      );
      setDeleteLoading(false);
    }
  };

  const canConfirmDelete =
    deletePassword.length > 0 &&
    deleteConfirmWord.trim() === DELETE_CONFIRMATION_WORD;

  const handleAddTeamMember = async (e) => {
    e.preventDefault();
    if (!teamMemberUsername.trim()) return;
    setTeamError(null);
    setTeamSuccess(null);
    setTeamLoading(true);
    try {
      const member = await addTeamMember(teamMemberUsername.trim());
      setTeamMembers((prev) => [...prev, member]);
      setTeamMemberUsername("");
      const message = `${member.username} added to your team.`;
      setTeamSuccess(message);
      showToast(message, "success");
      await loadTeamMembers();
    } catch (err) {
      const message =
        err?.response?.data?.message || "Could not add that team member.";
      setTeamError(message);
      showToast(message, "error", 5000);
    } finally {
      setTeamLoading(false);
    }
  };

  const handleRemoveTeamMember = async (teamMemberId) => {
    setTeamError(null);
    setTeamSuccess(null);
    setRemovingId(teamMemberId);
    try {
      await removeTeamMember(teamMemberId);
      const message = "Team member removed.";
      setTeamSuccess(message);
      showToast(message, "success");
      // Let the row's exit animation play before it actually leaves the
      // list — removing it from state immediately would just make it pop
      // out with no transition.
      setTimeout(() => {
        setTeamMembers((prev) =>
          prev.filter((member) => member.id !== teamMemberId),
        );
        setRemovingId(null);
      }, 220);
    } catch (err) {
      setRemovingId(null);
      const message =
        err?.response?.data?.message || "Could not remove that team member.";
      setTeamError(message);
      showToast(message, "error", 5000);
    }
  };

  return (
    <Box className="authPage">
      <Box className="authCard" sx={{ maxWidth: 720 }}>
        <Typography variant="h5" gutterBottom>
          Account settings
        </Typography>

        <Tabs
          value={activeTab}
          onChange={(_, value) => {
            setActiveTab(value);
            setSearchParams({ tab: value }, { replace: true });
          }}
          sx={{
            mb: 3,
            borderBottom: "1px solid rgba(0,0,0,0.06)",
            minHeight: 0,
            ".MuiTabs-flexContainer": {
              gap: 1,
            },
            ".MuiTab-root": {
              fontWeight: 700,
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              fontSize: "0.78rem",
              minHeight: 42,
              color: "rgba(17,17,17,0.56)",
              padding: "10px 0 12px",
              transition: "color 180ms ease",
              "&.Mui-selected": {
                color: "#d92d2d",
              },
            },
            ".MuiTabs-indicator": {
              backgroundColor: "#d92d2d",
              height: 3,
              borderRadius: "99px",
            },
          }}
        >
          <Tab value="account" label="Account settings" />
          <Tab value="team" label="My Team" />
        </Tabs>

        {profileError && (
          <Alert severity="error" sx={{ my: 2 }}>
            {profileError}
          </Alert>
        )}
        {profileSuccess && (
          <Alert severity="success" sx={{ my: 2 }}>
            {profileSuccess}
          </Alert>
        )}

        {activeTab === "account" ? (
          <Box className="teamPanel">
            <form onSubmit={handleProfileSubmit}>
              <TextField
                fullWidth
                margin="normal"
                label="Username"
                name="username"
                value={profileForm.username}
                onChange={handleProfileChange}
                required
              />
              <TextField
                fullWidth
                margin="normal"
                label="Email"
                name="email"
                type="email"
                value={profileForm.email}
                InputProps={{ readOnly: true }}
                helperText="Login codes are sent here. To change it, send us a request. We confirm with this address first, so nobody who gets into your account can move it."
              />
              <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", mt: 2 }}>
                <Button
                  type="submit"
                  variant="contained"
                  disabled={profileLoading}
                >
                  {profileLoading ? (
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

            <Divider sx={{ my: 4 }} />

            <Typography variant="h6" gutterBottom>
              Change password
            </Typography>

            {passwordError && (
              <Alert severity="error" sx={{ my: 2 }}>
                {passwordError}
              </Alert>
            )}
            {passwordSuccess && (
              <Alert severity="success" sx={{ my: 2 }}>
                {passwordSuccess}
              </Alert>
            )}

            <form onSubmit={handlePasswordSubmit}>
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
                disabled={passwordLoading}
              >
                {passwordLoading ? (
                  <CircularProgress size={22} />
                ) : (
                  "Update password"
                )}
              </Button>
            </form>

            <Divider sx={{ my: 4 }} />

            <Typography variant="h6" gutterBottom>
              Delete account
            </Typography>
            <Typography variant="body2" sx={{ color: "text.secondary", mb: 2 }}>
              Permanently deletes your login, your store profile and your saved
              payments key. This can't be undone. Orders buyers have already
              placed are kept as their purchase record.
            </Typography>
            <Button
              variant="outlined"
              color="error"
              onClick={() => setDeleteOpen(true)}
            >
              Delete my account
            </Button>
          </Box>
        ) : (
          <Stack spacing={3} className="teamPanel" sx={{ position: "relative" }}>
            <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
              <Box
                className="teamIntroIcon"
                sx={{
                  width: 52,
                  height: 52,
                  flexShrink: 0,
                  borderRadius: "16px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  background: "linear-gradient(135deg, #2b2b2b, #000)",
                  boxShadow: "0 8px 20px rgba(0,0,0,0.18)",
                }}
              >
                <GroupsRounded sx={{ color: "#fff", fontSize: 28 }} />
              </Box>
              <Typography
                variant="body1"
                sx={{
                  color: "rgba(17,17,17,0.72)",
                  fontSize: "1.02rem",
                  lineHeight: 1.5,
                  letterSpacing: "-0.01em",
                }}
              >
                Add team members and share products so they can scan the
                event list you assign them.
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
                p: 2,
                borderRadius: 4,
                border: "1px solid rgba(17,17,17,0.1)",
                background:
                  "linear-gradient(180deg, rgba(0,0,0,0.02), rgba(0,0,0,0))",
              }}
            >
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
                    background: "#fff",
                    height: 58,
                    fontSize: "1.05rem",
                    transition: "all 180ms ease",
                    "& fieldset": {
                      borderColor: "rgba(17,17,17,0.16)",
                    },
                    "&:hover fieldset": {
                      borderColor: "rgba(17,17,17,0.28)",
                    },
                    "&.Mui-focused fieldset": {
                      borderColor: "#d92d2d",
                      borderWidth: 1.5,
                      boxShadow: "0 0 0 4px rgba(217,45,45,0.08)",
                    },
                  },
                  "& .MuiInputLabel-root.Mui-focused": {
                    color: "#d92d2d",
                  },
                }}
              />
              <Button
                type="submit"
                variant="contained"
                startIcon={
                  teamLoading ? null : <PersonAddRounded sx={{ fontSize: 20 }} />
                }
                disabled={teamLoading || !teamMemberUsername.trim()}
                sx={{
                  minWidth: 180,
                  height: 58,
                  borderRadius: "999px",
                  px: 3,
                  fontWeight: 700,
                  textTransform: "none",
                  fontSize: "1.02rem",
                }}
              >
                {teamLoading ? <CircularProgress size={18} sx={{ color: "#fff" }} /> : "Add member"}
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
                  sx={{ fontWeight: 800, letterSpacing: "-0.03em" }}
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
                    py: 5,
                    px: 3,
                    borderRadius: 4,
                    border: "1.5px dashed rgba(17,17,17,0.16)",
                    background: "rgba(17,17,17,0.015)",
                  }}
                >
                  <Box
                    className="teamIntroIcon"
                    sx={{
                      width: 56,
                      height: 56,
                      mx: "auto",
                      mb: 1.5,
                      borderRadius: "50%",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      background: "rgba(17,17,17,0.06)",
                    }}
                  >
                    <GroupsRounded sx={{ color: "rgba(17,17,17,0.4)", fontSize: 28 }} />
                  </Box>
                  <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 0.5 }}>
                    No team members yet
                  </Typography>
                  <Typography variant="body2" sx={{ color: "text.secondary" }}>
                    Add someone above to let them scan the event list you
                    assign them.
                  </Typography>
                </Box>
              ) : (
                <Stack spacing={1.5}>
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
                          borderRadius: 3,
                          p: 1.6,
                          pr: { xs: 1.6, sm: 2 },
                          background: "#fff",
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
                              width: 44,
                              height: 44,
                              flexShrink: 0,
                              borderRadius: "50%",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              background: getAvatarGradient(
                                member.username || member.email,
                              ),
                              color: "#fff",
                              fontWeight: 700,
                              fontSize: "0.95rem",
                              boxShadow: "0 4px 12px rgba(0,0,0,0.14)",
                            }}
                          >
                            {getInitials(member.username)}
                          </Box>
                          <Box sx={{ minWidth: 0 }}>
                            <Typography
                              variant="subtitle1"
                              sx={{ fontWeight: 700, letterSpacing: "-0.02em", lineHeight: 1.25 }}
                            >
                              {member.username}
                            </Typography>
                            <Typography
                              variant="body2"
                              sx={{ color: "text.secondary", overflowWrap: "anywhere" }}
                            >
                              {member.email}
                            </Typography>
                          </Box>
                        </Box>
                        <Tooltip title="Remove from team">
                          <span style={{ width: "100%", maxWidth: 160 }}>
                            <Button
                              color="error"
                              variant="outlined"
                              size="small"
                              startIcon={
                                isRemoving ? null : <DeleteOutlineRounded sx={{ fontSize: 18 }} />
                              }
                              onClick={() => handleRemoveTeamMember(member.id)}
                              disabled={isRemoving}
                              sx={{
                                borderRadius: "999px",
                                width: { xs: "100%", sm: "auto" },
                                minWidth: { xs: "auto", sm: 140 },
                                fontWeight: 600,
                                textTransform: "none",
                                transition: "transform 150ms ease, background 150ms ease",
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
            </Box>
          </Stack>
        )}
      </Box>

      {/* accountDialog (Signup.scss): a Dialog is portalled to <body>,
          outside .authCard, so it needs the card's styles applied itself. */}
      <Dialog
        open={deleteOpen}
        onClose={closeDeleteDialog}
        fullWidth
        maxWidth="xs"
        PaperProps={{ className: "accountDialog" }}
      >
        <DialogTitle>Delete your account?</DialogTitle>
        <DialogContent>
          <DialogContentText sx={{ mb: 2 }}>
            This removes your account, your store profile and your payments key
            for good. There's no way to restore any of it.
          </DialogContentText>

          {deleteError && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {deleteError}
            </Alert>
          )}

          <TextField
            fullWidth
            margin="dense"
            label="Your password"
            type="password"
            value={deletePassword}
            onChange={(e) => setDeletePassword(e.target.value)}
            autoComplete="current-password"
          />
          <TextField
            fullWidth
            margin="dense"
            label={`Type ${DELETE_CONFIRMATION_WORD} to confirm`}
            value={deleteConfirmWord}
            onChange={(e) => setDeleteConfirmWord(e.target.value)}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={closeDeleteDialog} disabled={deleteLoading}>
            Cancel
          </Button>
          <Button
            color="error"
            variant="contained"
            onClick={handleDeleteAccount}
            disabled={!canConfirmDelete || deleteLoading}
          >
            {deleteLoading ? <CircularProgress size={22} /> : "Delete account"}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default Profile;
