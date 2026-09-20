import React, { useCallback, useEffect, useState } from "react";
import Skeleton from "react-loading-skeleton";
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
  fetchTeamMembersPage,
  addTeamMember,
  removeTeamMember,
} from "../../api/accountApi";
import { fetchMyProducts } from "../../api/storeApi";
import ListPager from "../StoreSetup/ListPager";
import { setCredentials, logout } from "../../redux/authSlice";
import "../Signup/Signup.scss";
import "./Profile.scss";
import { showToast } from "../../lib/toastStore";
import { useAsyncAction } from "../../hooks/useAsyncAction";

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
    parts.length > 1 ? `${parts[0][0]}${parts[1][0]}` : trimmed.slice(0, 2);
  return initials.toUpperCase();
};

// Typing the word is deliberate friction. This action destroys the
// merchant's storefront along with the login, and a dialog whose only
// control is a red button is one mis-tap away from doing that.
const DELETE_CONFIRMATION_WORD = "DELETE";

const ProfileSkeleton = () => (
  <Box className="authPage profilePage profilePageLoading" aria-busy="true">
    <Box className="authCard" sx={{ maxWidth: 720 }}>
      <Skeleton className="profileSkeletonTitle" width="180px" height={24} />
      <div className="profileSkeletonTabs">
        <Skeleton width="122px" height={18} />
        <Skeleton width="72px" height={18} />
      </div>
      <div className="profileSkeletonPanel">
        <Skeleton height={50} />
        <Skeleton height={50} />
        <div className="profileSkeletonActions">
          <Skeleton width="128px" height={42} />
          <Skeleton width="176px" height={42} />
        </div>
        <Skeleton className="profileSkeletonDivider" height={1} />
        <Skeleton width="142px" height={20} />
        <Skeleton height={50} />
        <Skeleton height={50} />
        <Skeleton height={50} />
        <Skeleton width="148px" height={42} />
      </div>
    </Box>
  </Box>
);

// General account settings — username and password; the email is shown but
// changes only on request. Distinct from AccountPayments, which is only
// about the ivanaservertenant tenant payments API key.
const Profile = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const currentUser = useSelector((state) => state.auth.user);

  // ── Profile form ─────────────────────────────────────────────────────────

  const [profileForm, setProfileForm] = useState({ username: "", email: "" });
  const [profileLoading, setProfileLoading] = useState(true);
  const [runProfileUpdate, profileAction] = useAsyncAction(
    async ({ username }) => {
      const updated = await updateAccount({ username });
      dispatch(setCredentials({ user: { ...currentUser, ...updated } }));
      return "Profile updated.";
    },
    { fallback: "Could not update your profile. Please try again." },
  );

  // ── Password form ─────────────────────────────────────────────────────────

  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    password: "",
    passwordConfirmation: "",
  });
  const [runPasswordChange, passwordAction] = useAsyncAction(
    async (form) => {
      if (form.password !== form.passwordConfirmation) {
        // Throw a plain Error so the hook's err.message extraction picks it
        // up — no server round-trip needed for a client-side check.
        throw new Error("New password and confirmation don't match.");
      }
      await changePassword({
        currentPassword: form.currentPassword,
        password: form.password,
      });
      setPasswordForm({
        currentPassword: "",
        password: "",
        passwordConfirmation: "",
      });
      return "Password updated. You've been signed out on your other devices.";
    },
    { fallback: "Could not change your password. Please try again." },
  );

  // ── Delete account dialog ─────────────────────────────────────────────────

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteConfirmWord, setDeleteConfirmWord] = useState("");
  const [runDeleteAccount, deleteAction] = useAsyncAction(
    async ({ password }) => {
      await deleteAccount({ password });
      // The server has already cleared the auth cookie, so there's no
      // logoutRequest() to make — only the client's own copy of the
      // session is left to drop. Navigate before clearing, or
      // ProtectedRoute unmounts this component mid-update and the redirect
      // never runs.
      navigate("/", { replace: true });
      dispatch(logout());
    },
    { fallback: "Could not delete your account. Please try again." },
  );

  // ── Team tab ──────────────────────────────────────────────────────────────

  const [activeTab, setActiveTab] = useState(
    searchParams.get("tab") === "team" ? "team" : "account",
  );
  const [teamMembers, setTeamMembers] = useState([]);
  const [teamTotalCount, setTeamTotalCount] = useState(0);
  const [teamPage, setTeamPage] = useState(1);
  const [teamProductId, setTeamProductId] = useState("ALL");
  const [teamProducts, setTeamProducts] = useState([]);
  const [teamMemberUsername, setTeamMemberUsername] = useState("");
  const [teamError, setTeamError] = useState(null);
  const [teamSuccess, setTeamSuccess] = useState(null);
  // Id of the row currently playing its exit animation. Kept separate from
  // teamMembers so the row can animate out before it's actually removed
  // from the list, instead of just vanishing.
  const [removingId, setRemovingId] = useState(null);

  const loadTeamMembers = useCallback(async () => {
    try {
      const result = await fetchTeamMembersPage({
        page: teamPage,
        pageSize: 20,
        productId: teamProductId === "ALL" ? undefined : teamProductId,
      });
      setTeamMembers(result.members);
      setTeamTotalCount(result.totalCount);
    } catch (err) {
      setTeamError(err?.response?.data?.message || "Could not load your team.");
    }
  }, [teamPage, teamProductId]);

  const [runAddTeamMember, { loading: teamLoading }] = useAsyncAction(
    async (username) => {
      const member = await addTeamMember(username);
      setTeamMemberUsername("");
      setTeamPage(1);
      await loadTeamMembers();
      return `${member.username} added to your team.`;
    },
    {
      fallback: "Could not add that team member.",
      onSuccess: (message) => {
        setTeamSuccess(message);
        showToast(message, "success");
      },
      onError: (_, message) => {
        setTeamError(message);
        showToast(message, "error", 5000);
      },
    },
  );

  // ── Effects ───────────────────────────────────────────────────────────────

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
      fetchMyProducts()
        .then(setTeamProducts)
        .catch(() => setTeamProducts([]));
    }
  }, [activeTab, loadTeamMembers]);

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
      })
      .finally(() => {
        if (!cancelled) setProfileLoading(false);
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

  // ── Handlers ──────────────────────────────────────────────────────────────

  const handleProfileChange = (e) => {
    setProfileForm({ ...profileForm, [e.target.name]: e.target.value });
  };

  const handleProfileSubmit = (e) => {
    e.preventDefault();
    runProfileUpdate({ username: profileForm.username });
  };

  const handlePasswordChange = (e) => {
    setPasswordForm({ ...passwordForm, [e.target.name]: e.target.value });
  };

  const handlePasswordSubmit = (e) => {
    e.preventDefault();
    runPasswordChange(passwordForm);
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
    if (deleteAction.loading) return; // mid-request: the account may already be gone
    setDeleteOpen(false);
    setDeletePassword("");
    setDeleteConfirmWord("");
    deleteAction.reset(); // clear any lingering error so it's gone if dialog reopens
  };

  const handleDeleteAccount = () => {
    runDeleteAccount({ password: deletePassword });
  };

  const canConfirmDelete =
    deletePassword.length > 0 &&
    deleteConfirmWord.trim() === DELETE_CONFIRMATION_WORD;

  const handleAddTeamMember = (e) => {
    e.preventDefault();
    if (!teamMemberUsername.trim()) return;
    setTeamError(null);
    setTeamSuccess(null);
    runAddTeamMember(teamMemberUsername.trim());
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

  // ── Render ────────────────────────────────────────────────────────────────

  if (profileLoading) return <ProfileSkeleton />;

  return (
    <Box className="authPage profilePage">
      <Box className="authCard" sx={{ maxWidth: 720 }}>
        <Typography variant="h5" gutterBottom sx={{ fontSize: "1.25rem" }}>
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

        {profileAction.error && (
          <Alert severity="error" sx={{ my: 2 }}>
            {profileAction.error}
          </Alert>
        )}
        {profileAction.success && (
          <Alert severity="success" sx={{ my: 2 }}>
            {profileAction.success}
          </Alert>
        )}

        {activeTab === "account" ? (
          <Box className="teamPanel accountPanel">
            <form onSubmit={handleProfileSubmit}>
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
          <Stack
            spacing={2}
            className="teamPanel"
            sx={{ position: "relative" }}
          >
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
                    "linear-gradient(135deg, #2b2b2b, var(--color-ink))",
                  boxShadow: "0 8px 20px rgba(0,0,0,0.18)",
                }}
              >
                <GroupsRounded
                  sx={{ color: "var(--color-paper)", fontSize: 24 }}
                />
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
                Add team members and share products so they can scan the event
                list you assign them.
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
                      <PersonOutlineRounded
                        sx={{ color: "rgba(17,17,17,0.4)" }}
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
                    fontSize: "0.9rem",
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
                  teamLoading ? null : (
                    <PersonAddRounded sx={{ fontSize: 20 }} />
                  )
                }
                disabled={teamLoading || !teamMemberUsername.trim()}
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
                {teamLoading ? (
                  <CircularProgress
                    size={18}
                    sx={{ color: "var(--color-paper)" }}
                  />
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
                    Add someone above to let them scan the event list you assign
                    them.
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
                          <span style={{ width: "100%", maxWidth: 160 }}>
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
                              disabled={isRemoving}
                              sx={{
                                borderRadius: "8px",
                                width: { xs: "100%", sm: "auto" },
                                minWidth: { xs: "auto", sm: 140 },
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
                noun="team member"
                onChange={setTeamPage}
                className="teamMembersPager"
                summaryIcon={
                  <GroupsRounded
                    aria-hidden="true"
                    sx={{ fontSize: 18 }}
                  />
                }
              />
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

          {deleteAction.error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {deleteAction.error}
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
          <Button onClick={closeDeleteDialog} disabled={deleteAction.loading}>
            Cancel
          </Button>
          <Button
            color="error"
            variant="contained"
            onClick={handleDeleteAccount}
            disabled={!canConfirmDelete || deleteAction.loading}
          >
            {deleteAction.loading ? (
              <CircularProgress size={22} />
            ) : (
              "Delete account"
            )}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default Profile;
