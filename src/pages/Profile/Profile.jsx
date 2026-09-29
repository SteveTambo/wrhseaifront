// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import DeleteAccountDialog from "./DeleteAccountDialog";
import WalletPanel from "./WalletPanel";
import React, { useCallback, useEffect, useReducer, useState } from "react";
import ProfileSkeleton from "./ProfileSkeleton";
import { getInitials } from "./profileAvatar";
import { useDispatch, useSelector } from "react-redux";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Box, TextField, Typography, Alert, Tabs, Tab } from "@mui/material";
import GroupsRounded from "@mui/icons-material/GroupsRounded";
import PersonAddRounded from "@mui/icons-material/PersonAddRounded";
import ManageAccountsRounded from "@mui/icons-material/ManageAccountsRounded";
import AccountBalanceWalletRounded from "@mui/icons-material/AccountBalanceWalletRounded";
import {
  fetchAccount,
  updateAccount,
  changePassword,
  deleteAccount,
  fetchTeamMembersPage,
  requestTeamMemberOtp,
  addTeamMember,
  removeTeamMember,
} from "../../api/accountApi";
import { fetchMyProducts } from "../../api/storeApi";
import { setCredentials, logout } from "../../redux/authSlice";
import "../Signup/Signup.scss";
import { AccountSettingsTab, TeamManagementTab } from "./ProfilePanels";
import "./Profile.scss";
import { showToast } from "../../lib/toastStore";
import { useAsyncAction } from "../../hooks/useAsyncAction";
import SharedDialog from "../../components/SharedDialog/SharedDialog";
import "../../components/ReportModal/ReportModal.scss";

// Deterministic per-member avatar colour so the same person always gets
// the same gradient across sessions, instead of a random one on every
// render — a stable visual anchor makes the list easier to scan.
const DELETE_CONFIRMATION_WORD = "DELETE";

const initialAccountForms = {
  profile: { username: "", email: "" },
  password: {
    currentPassword: "",
    password: "",
    passwordConfirmation: "",
  },
};

function accountFormsReducer(state, action) {
  switch (action.type) {
    case "profile-replace":
      return { ...state, profile: action.form };
    case "profile-field":
      return {
        ...state,
        profile: { ...state.profile, [action.field]: action.value },
      };
    case "password-field":
      return {
        ...state,
        password: { ...state.password, [action.field]: action.value },
      };
    case "password-reset":
      return { ...state, password: initialAccountForms.password };
    default:
      return state;
  }
}

const Profile = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const currentUser = useSelector((state) => state.auth.user);

  // ── Profile form ─────────────────────────────────────────────────────────

  const [accountForms, dispatchAccountForms] = useReducer(
    accountFormsReducer,
    initialAccountForms,
  );
  const { profile: profileForm, password: passwordForm } = accountForms;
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
      dispatchAccountForms({ type: "password-reset" });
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
    ["team", "wallet"].includes(searchParams.get("tab"))
      ? searchParams.get("tab")
      : "account",
  );
  const [teamMembers, setTeamMembers] = useState([]);
  const [teamTotalCount, setTeamTotalCount] = useState(0);
  const [teamPage, setTeamPage] = useState(1);
  const [teamProductId, setTeamProductId] = useState("ALL");
  const [teamProducts, setTeamProducts] = useState([]);
  const [teamMemberUsername, setTeamMemberUsername] = useState("");
  const [teamError, setTeamError] = useState(null);
  const [teamSuccess, setTeamSuccess] = useState(null);
  const [teamOtpOpen, setTeamOtpOpen] = useState(false);
  const [teamOtpUsername, setTeamOtpUsername] = useState("");
  const [teamOtpCode, setTeamOtpCode] = useState("");
  const [teamOtpSending, setTeamOtpSending] = useState(false);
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

  const [runAddTeamMember, teamAddAction] = useAsyncAction(
    async ({ username, code }) => {
      const member = await addTeamMember(username, code);
      setTeamMemberUsername("");
      setTeamPage(1);
      await loadTeamMembers();
      return `${member.username} added to your team.`;
    },
    {
      fallback: "Could not add that team member.",
      onSuccess: (message) => {
        setTeamOtpOpen(false);
        setTeamOtpCode("");
        setTeamSuccess(message);
        showToast(message, "success");
      },
      onError: (_, message) => {
        setTeamError(message);
        showToast(message, "error", 5000);
      },
    },
  );
  const { loading: teamLoading } = teamAddAction;

  // ── Effects ───────────────────────────────────────────────────────────────

  useEffect(() => {
    const requestedTab = searchParams.get("tab");
    const nextTab = ["team", "wallet"].includes(requestedTab)
      ? requestedTab
      : "account";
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
        dispatchAccountForms({
          type: "profile-replace",
          form: { username: data.username, email: data.email },
        });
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
      dispatchAccountForms({
        type: "profile-replace",
        form: { username: currentUser.username, email: currentUser.email },
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser]);

  // ── Handlers ──────────────────────────────────────────────────────────────

  const handleProfileChange = (e) => {
    dispatchAccountForms({
      type: "profile-field",
      field: e.target.name,
      value: e.target.value,
    });
  };

  const handleProfileSubmit = (e) => {
    e.preventDefault();
    runProfileUpdate({ username: profileForm.username });
  };

  const handlePasswordChange = (e) => {
    dispatchAccountForms({
      type: "password-field",
      field: e.target.name,
      value: e.target.value,
    });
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
    const username = teamMemberUsername.trim();
    if (!username || teamOtpSending) return;
    setTeamError(null);
    setTeamSuccess(null);
    teamAddAction.reset();
    setTeamOtpSending(true);
    requestTeamMemberOtp(username)
      .then(() => {
        setTeamOtpUsername(username);
        setTeamOtpCode("");
        setTeamOtpOpen(true);
      })
      .catch((err) => {
        const message =
          err?.response?.data?.message ||
          "Could not send the verification code. Please try again.";
        setTeamError(message);
        showToast(message, "error", 5000);
      })
      .finally(() => setTeamOtpSending(false));
  };

  const closeTeamOtpDialog = () => {
    if (teamLoading || teamOtpSending) return;
    setTeamOtpOpen(false);
    setTeamOtpCode("");
    teamAddAction.reset();
  };

  const handleVerifyTeamMemberOtp = (e) => {
    e.preventDefault();
    if (teamOtpCode.length !== 6) return;
    runAddTeamMember({ username: teamOtpUsername, code: teamOtpCode });
  };

  const handleResendTeamMemberOtp = () => {
    if (teamOtpSending) return;
    teamAddAction.reset();
    setTeamOtpSending(true);
    requestTeamMemberOtp(teamOtpUsername)
      .catch((err) => {
        const message =
          err?.response?.data?.message ||
          "Could not resend the verification code. Please try again.";
        setTeamError(message);
        showToast(message, "error", 5000);
      })
      .finally(() => setTeamOtpSending(false));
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
      <Box className="authCard profileGlassCard" sx={{ maxWidth: 720 }}>
        <Box className="profileHero">
          <Box className="profileHeroGlow profileHeroGlowOne" />
          <Box className="profileHeroGlow profileHeroGlowTwo" />
          <Box className="profileAvatarOrb" aria-hidden="true">
            {getInitials(profileForm.username || currentUser?.username || "WR")}
          </Box>
          <Box className="profileHeroCopy">
            <Typography className="profileEyebrow">WRHSE ACCOUNT</Typography>
            <Typography variant="h5" className="profileHeroTitle">
              {profileForm.username || currentUser?.username || "Your account"}
            </Typography>
            <Typography className="profileHeroSubtitle">
              Manage your identity, team access and HBX rewards from one place.
            </Typography>
          </Box>
          <Box className="profileHeroMark" aria-hidden="true">
            W
          </Box>
        </Box>

        <Tabs
          className="profileTabs"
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
                color: "var(--color-primary)",
              },
            },
            ".MuiTabs-indicator": {
              backgroundColor: "var(--color-primary)",
              height: 3,
              borderRadius: "99px",
            },
          }}
        >
          <Tab
            value="account"
            icon={<ManageAccountsRounded />}
            iconPosition="start"
            label="Account"
          />
          <Tab
            value="team"
            icon={<GroupsRounded />}
            iconPosition="start"
            label="My Team"
          />
          <Tab
            value="wallet"
            icon={<AccountBalanceWalletRounded />}
            iconPosition="start"
            label="Wallet"
          />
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
          <AccountSettingsTab
            profileForm={profileForm}
            handleProfileSubmit={handleProfileSubmit}
            handleProfileChange={handleProfileChange}
            emailChangeRequest={emailChangeRequest}
            profileAction={profileAction}
            passwordAction={passwordAction}
            passwordForm={passwordForm}
            handlePasswordSubmit={handlePasswordSubmit}
            handlePasswordChange={handlePasswordChange}
            setDeleteOpen={setDeleteOpen}
          />
        ) : activeTab === "wallet" ? (
          <WalletPanel
            rewardPoints={currentUser?.rewardPoints ?? 0}
            onRewardsClaimed={(result) =>
              dispatch(
                setCredentials({
                  user: { ...currentUser, rewardPoints: result.rewardPoints },
                }),
              )
            }
          />
        ) : (
          <TeamManagementTab
            teamError={teamError}
            teamSuccess={teamSuccess}
            handleAddTeamMember={handleAddTeamMember}
            teamProductId={teamProductId}
            setTeamProductId={setTeamProductId}
            setTeamPage={setTeamPage}
            teamProducts={teamProducts}
            teamMemberUsername={teamMemberUsername}
            setTeamMemberUsername={setTeamMemberUsername}
            teamLoading={teamLoading}
            teamOtpSending={teamOtpSending}
            teamMembers={teamMembers}
            removingId={removingId}
            handleRemoveTeamMember={handleRemoveTeamMember}
            teamTotalCount={teamTotalCount}
            teamPage={teamPage}
          />
        )}
      </Box>

      <SharedDialog
        open={teamOtpOpen}
        busy={teamLoading || teamOtpSending}
        onClose={closeTeamOtpDialog}
        aria-labelledby="teamMemberOtpTitle"
        slotProps={{ paper: { className: "reportModal" } }}
      >
        <div className="reportModalHeader">
          <div className="reportModalTitle">
            <span className="reportModalIcon reportModalIcon--neutral">
              <PersonAddRounded fontSize="small" />
            </span>
            <h3 id="teamMemberOtpTitle">Verify team member</h3>
          </div>
          <button
            type="button"
            onClick={closeTeamOtpDialog}
            disabled={teamLoading || teamOtpSending}
            aria-label="Close"
          >
            ×
          </button>
        </div>
        <p>
          Enter the 6-digit code sent to your email to add {teamOtpUsername}.
        </p>
        {teamAddAction.error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {teamAddAction.error}
          </Alert>
        )}
        <form onSubmit={handleVerifyTeamMemberOtp} className="teamOtpForm">
          <TextField
            fullWidth
            margin="normal"
            className="authCodeInput"
            label="6-digit code"
            value={teamOtpCode}
            onChange={(e) =>
              setTeamOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))
            }
            inputMode="numeric"
            autoComplete="one-time-code"
            slotProps={{ htmlInput: { maxLength: 6 } }}
            required
            // Focus deliberately moves to the code field when the dialog appears.
            // eslint-disable-next-line jsx-a11y/no-autofocus
            autoFocus
          />
          <div className="reportModalButtons">
            <button
              type="button"
              className="reportCancelBtn"
              onClick={closeTeamOtpDialog}
              disabled={teamLoading || teamOtpSending}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="reportSubmitBtn"
              disabled={teamLoading || teamOtpCode.length !== 6}
            >
              {teamLoading ? "Verifying..." : "Verify and add"}
            </button>
          </div>
        </form>
        <Typography variant="body2" className="teamOtpResendRow">
          Didn't get a code?{" "}
          <Link
            to="#"
            onClick={(e) => {
              e.preventDefault();
              handleResendTeamMemberOtp();
            }}
          >
            Resend code
          </Link>
        </Typography>
      </SharedDialog>

      {/* accountDialog (Signup.scss): a Dialog is portalled to <body>,
          outside .authCard, so it needs the card's styles applied itself. */}
      <DeleteAccountDialog
        deleteOpen={deleteOpen}
        closeDeleteDialog={closeDeleteDialog}
        deleteAction={deleteAction}
        deletePassword={deletePassword}
        setDeletePassword={setDeletePassword}
        deleteConfirmWord={deleteConfirmWord}
        setDeleteConfirmWord={setDeleteConfirmWord}
        canConfirmDelete={canConfirmDelete}
        handleDeleteAccount={handleDeleteAccount}
      />
    </Box>
  );
};

export default Profile;
