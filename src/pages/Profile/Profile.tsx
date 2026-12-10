import React, {
  useCallback,
  useEffect,
  useReducer,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react";
import i18n from "../../i18n";
import "../../i18n/lazy";
import ProfileSkeleton from "./ProfileSkeleton";
import ProfilePageContent from "./ProfilePageContent";
import { profileTabFromQuery, type ProfileTab } from "./profileTabs";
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
import { deleteAccount } from "../../api/accountApi";
import { refreshCredentials, logout } from "../../redux/authSlice";
import { useAsyncAction } from "../../hooks/useAsyncAction";
import "../Signup/Signup.scss";
import "./Profile.scss";
import useProfileAccountData from "./useProfileAccountData";
import useProfileAccountActions from "./useProfileAccountActions";
import "../../components/ReportModal/ReportModal.scss";

interface AccountForms {
  profile: { username: string; email: string };
  password: {
    currentPassword: string;
    password: string;
    passwordConfirmation: string;
  };
}

type AccountFormsAction =
  | { type: "profile-replace"; form: AccountForms["profile"] }
  | { type: "profile-field"; field: "username" | "email"; value: string }
  | {
      type: "password-field";
      field: keyof AccountForms["password"];
      value: string;
    }
  | { type: "password-reset" };

interface ProfileUser {
  id: string | number;
  username: string;
  email: string;
  createdAt?: string;
  rewardPoints?: number;
  isAdmin?: boolean;
  accountMode?: "CONSUMER" | "BUSINESS" | null;
}

const initialAccountForms: AccountForms = {
  profile: { username: "", email: "" },
  password: {
    currentPassword: "",
    password: "",
    passwordConfirmation: "",
  },
};

function accountFormsReducer(
  state: AccountForms,
  action: AccountFormsAction,
): AccountForms {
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

function useProfileTabQuery({
  activeTab,
  setActiveTab,
  searchParams,
  setSearchParams,
  accountMode,
}: {
  activeTab: ProfileTab;
  setActiveTab: Dispatch<SetStateAction<ProfileTab>>;
  searchParams: URLSearchParams;
  setSearchParams: ReturnType<typeof useSearchParams>[1];
  accountMode: ProfileUser["accountMode"];
}) {
  useEffect(() => {
    const requestedTab = searchParams.get("tab");
    const nextTab = profileTabFromQuery(requestedTab, accountMode);
    if (
      accountMode === "CONSUMER" &&
      (requestedTab === "team" || requestedTab === "advertising")
    ) {
      setSearchParams({ tab: "account" }, { replace: true });
    }
    if (accountMode === "BUSINESS" && requestedTab === "delivery") {
      setSearchParams({ tab: "account" }, { replace: true });
    }
    if (activeTab !== nextTab) {
      setActiveTab(nextTab);
    }
  }, [searchParams, activeTab, accountMode, setActiveTab, setSearchParams]);
}

const Profile = () => {
  const accountScope = useAccountScope();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const currentUser = useSelector(
    (state: { auth: { user: ProfileUser | null } }) => state.auth.user,
  );
  const currentUserId = currentUser?.id;

  const [accountForms, dispatchAccountForms] = useReducer(
    accountFormsReducer,
    initialAccountForms,
  );
  const { profile: profileForm, password: passwordForm } = accountForms;
  const refreshAccount = useCallback(
    (data: ProfileUser) => {
      if (currentUserId == null) return;
      dispatch(
        refreshCredentials({
          user: data,
          expectedUserId: currentUserId,
        }),
      );
    },
    [currentUserId, dispatch],
  );
  const profileLoading = useProfileAccountData({
    accountScope,
    dispatchAccountForms,
    refreshAccount,
  });
  const { runProfileUpdate, profileAction, runPasswordChange, passwordAction } =
    useProfileAccountActions({
      currentUser,
      dispatch,
      resetPasswordForm: () => dispatchAccountForms({ type: "password-reset" }),
    });

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteConfirmWord, setDeleteConfirmWord] = useState("");
  const [runDeleteAccount, deleteAction] = useAsyncAction(
    async ({ password }: { password: string }) => {
      await deleteAccount({ password });
      // The server already cleared the cookie. Navigate before clearing local
      // state, or ProtectedRoute unmounts this first and the redirect is lost.
      navigate("/", { replace: true });
      dispatch(logout());
    },
    { fallback: i18n.t("profileMsg.deleteFailed") },
  );

  const [activeTab, setActiveTab] = useState<ProfileTab>(() =>
    profileTabFromQuery(searchParams.get("tab"), currentUser?.accountMode),
  );
  const { teamProps, teamDialogProps } = useProfileTeamManagement(activeTab);
  useProfileTabQuery({
    activeTab,
    setActiveTab,
    searchParams,
    setSearchParams,
    accountMode: currentUser?.accountMode,
  });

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
        isConsumer={currentUser?.accountMode === "CONSUMER"}
        setActiveTab={setActiveTab}
        setSearchParams={setSearchParams}
        profileForm={profileForm}
        currentUser={currentUser}
        profileAction={profileAction}
        onRewardsClaimed={(result: { rewardPoints: number }) => {
          if (!currentUser) return;
          dispatch(
            refreshCredentials({
              user: { ...currentUser, rewardPoints: result.rewardPoints },
              expectedUserId: currentUser.id,
            }),
          );
        }}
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
