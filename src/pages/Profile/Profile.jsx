// @ts-nocheck

import React, { useEffect, useReducer, useState } from "react";
import ProfileSkeleton from "./ProfileSkeleton";
import ProfilePageContent from "./ProfilePageContent";
import ProfileDialogs from "./ProfileDialogs";
import useProfileTeamManagement from "./useProfileTeamManagement";
import {
  buildEmailChangeRequest,
  canConfirmAccountDeletion,
  createProfileFormHandlers,
} from "./profileFormHandlers";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAccountScope } from "../../lib/accountQueryScope";
import { fetchShared } from "../../lib/sharedFetch";
import {
  fetchAccount,
  updateAccount,
  changePassword,
  deleteAccount,
} from "../../api/accountApi";
import { refreshCredentials, logout } from "../../redux/authSlice";
import "../Signup/Signup.scss";
import "./Profile.scss";
import { useAsyncAction } from "../../hooks/useAsyncAction";
import "../../components/ReportModal/ReportModal.scss";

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
  const accountScope = useAccountScope();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const currentUser = useSelector((state) => state.auth.user);

  const [accountForms, dispatchAccountForms] = useReducer(
    accountFormsReducer,
    initialAccountForms,
  );
  const { profile: profileForm, password: passwordForm } = accountForms;
  const [profileLoading, setProfileLoading] = useState(true);
  const [runProfileUpdate, profileAction] = useAsyncAction(
    async ({ username }) => {
      const updated = await updateAccount({ username });
      dispatch(
        refreshCredentials({
          user: { ...currentUser, ...updated },
          expectedUserId: currentUser.id,
        }),
      );
      return "Profile updated.";
    },
    { fallback: "Could not update your profile. Please try again." },
  );

  const [runPasswordChange, passwordAction] = useAsyncAction(
    async (form) => {
      if (form.password !== form.passwordConfirmation) {
        // Plain Error so useAsyncAction shows its message.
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

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteConfirmWord, setDeleteConfirmWord] = useState("");
  const [runDeleteAccount, deleteAction] = useAsyncAction(
    async ({ password }) => {
      await deleteAccount({ password });
      // The server already cleared the cookie. Navigate before clearing local
      // state, or ProtectedRoute unmounts this first and the redirect is lost.
      navigate("/", { replace: true });
      dispatch(logout());
    },
    { fallback: "Could not delete your account. Please try again." },
  );

  const [activeTab, setActiveTab] = useState(
    ["team", "wallet", "advertising"].includes(searchParams.get("tab"))
      ? searchParams.get("tab")
      : "account",
  );
  const { teamProps, teamDialogProps } = useProfileTeamManagement(activeTab);

  useEffect(() => {
    const requestedTab = searchParams.get("tab");
    const nextTab = ["team", "wallet", "advertising"].includes(requestedTab)
      ? requestedTab
      : "account";
    if (activeTab !== nextTab) {
      setActiveTab(nextTab);
    }
  }, [searchParams, activeTab]);

  // Load the latest account rather than the copy cached at login.
  useEffect(() => {
    let cancelled = false;
    fetchShared(accountScope, "account", () => fetchAccount())
      .then((data) => {
        if (cancelled) return;
        dispatchAccountForms({
          type: "profile-replace",
          form: { username: data.username, email: data.email },
        });
        // Update the cached copy so newer fields (like isAdmin) appear.
        dispatch(
          refreshCredentials({ user: data, expectedUserId: currentUser.id }),
        );
      })
      .catch(() => {
        // Keep the cached copy on failure.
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

  const {
    handleProfileChange,
    handleProfileSubmit,
    handlePasswordChange,
    handlePasswordSubmit,
  } = createProfileFormHandlers({
    dispatchAccountForms,
    profileForm,
    passwordForm,
    runProfileUpdate,
    runPasswordChange,
  });

  // Accounts can't change their own email: login codes go there, so someone
  // with a session and the password could take the account over. The owner
  // requests it and an admin confirms. Opens Contact with the request
  // drafted.
  const emailChangeRequest = buildEmailChangeRequest(profileForm);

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

  const canConfirmDelete = canConfirmAccountDeletion(
    deletePassword,
    deleteConfirmWord,
  );

  if (profileLoading) return <ProfileSkeleton />;

  return (
    <>
      <ProfilePageContent
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        setSearchParams={setSearchParams}
        profileForm={profileForm}
        currentUser={currentUser}
        profileAction={profileAction}
        onRewardsClaimed={(result) =>
          dispatch(
            refreshCredentials({
              user: { ...currentUser, rewardPoints: result.rewardPoints },
              expectedUserId: currentUser.id,
            }),
          )
        }
        handleProfileSubmit={handleProfileSubmit}
        handleProfileChange={handleProfileChange}
        emailChangeRequest={emailChangeRequest}
        passwordAction={passwordAction}
        passwordForm={passwordForm}
        handlePasswordSubmit={handlePasswordSubmit}
        handlePasswordChange={handlePasswordChange}
        setDeleteOpen={setDeleteOpen}
        teamProps={teamProps}
      />
      <ProfileDialogs
        team={{ ...teamDialogProps, ownerEmail: currentUser?.email }}
        account={{
          deleteOpen,
          closeDeleteDialog,
          deleteAction,
          deletePassword,
          deleteConfirmWord,
          setDeletePassword,
          setDeleteConfirmWord,
          canConfirmDelete,
          handleDeleteAccount,
        }}
      />{" "}
    </>
  );
};

export default Profile;
