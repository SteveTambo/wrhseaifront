import type { AppDispatch } from "../../redux/store";
import i18n from "../../i18n";
import "../../i18n/lazy";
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
      if (!currentUser) throw new Error(i18n.t("profileMsg.sessionExpired"));
      const updated = await updateAccount({ username });
      dispatch(
        refreshCredentials({
          user: { ...currentUser, ...updated },
          expectedUserId: currentUser.id,
        }),
      );
      return i18n.t("profileMsg.profileUpdated");
    },
    { fallback: i18n.t("profileMsg.profileFailed") },
  );

  const [runPasswordChange, passwordAction] = useAsyncAction(
    async (form: PasswordForm) => {
      if (form.password !== form.passwordConfirmation) {
        throw new Error(i18n.t("profileMsg.passwordMismatch"));
      }
      await changePassword({
        currentPassword: form.currentPassword,
        password: form.password,
      });
      resetPasswordForm();
      return i18n.t("profileMsg.passwordUpdated");
    },
    { fallback: i18n.t("profileMsg.passwordFailed") },
  );

  return {
    runProfileUpdate,
    profileAction,
    runPasswordChange,
    passwordAction,
  };
}
