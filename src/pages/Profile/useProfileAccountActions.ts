import type { AppDispatch } from "../../redux/store";
import { changePassword, updateAccount } from "../../api/accountApi";
import { refreshCredentials } from "../../redux/authSlice";
import { useAsyncAction } from "../../hooks/useAsyncAction";

interface PasswordForm {
  currentPassword: string;
  password: string;
  passwordConfirmation: string;
}

interface ProfileUser {
  id: string | number;
  username: string;
  email: string;
  createdAt?: string;
  rewardPoints?: number;
  isAdmin?: boolean;
}

interface UseProfileAccountActionsOptions {
  currentUser: ProfileUser | null;
  dispatch: AppDispatch;
  resetPasswordForm: () => void;
}

export default function useProfileAccountActions({
  currentUser,
  dispatch,
  resetPasswordForm,
}: UseProfileAccountActionsOptions) {
  const [runProfileUpdate, profileAction] = useAsyncAction(
    async ({ username }: { username: string }) => {
      if (!currentUser) throw new Error("Your account session has expired.");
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
    async (form: PasswordForm) => {
      if (form.password !== form.passwordConfirmation) {
        throw new Error("New password and confirmation don't match.");
      }
      await changePassword({
        currentPassword: form.currentPassword,
        password: form.password,
      });
      resetPasswordForm();
      return "Password updated. You've been signed out on your other devices.";
    },
    { fallback: "Could not change your password. Please try again." },
  );

  return {
    runProfileUpdate,
    profileAction,
    runPasswordChange,
    passwordAction,
  };
}
