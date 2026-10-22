import type { ChangeEvent, FormEvent } from "react";
import { requireFields } from "../../lib/formValidation";
import i18n from "../../i18n";
import "../../i18n/lazy";

interface PasswordForm {
  currentPassword: string;
  password: string;
  passwordConfirmation: string;
}

type AccountFormsAction =
  | { type: "profile-field"; field: "username" | "email"; value: string }
  | { type: "password-field"; field: keyof PasswordForm; value: string };

interface ProfileFormHandlerDeps {
  dispatchAccountForms: (action: AccountFormsAction) => void;
  profileForm: { username: string; email: string };
  passwordForm: PasswordForm;
  runProfileUpdate: (input: { username: string }) => unknown;
  runPasswordChange: (form: PasswordForm) => unknown;
}

export interface ProfileFormHandlers {
  handleProfileChange: (event: ChangeEvent<HTMLInputElement>) => void;
  handleProfileSubmit: (event: FormEvent<HTMLFormElement>) => void;
  handlePasswordChange: (event: ChangeEvent<HTMLInputElement>) => void;
  handlePasswordSubmit: (event: FormEvent<HTMLFormElement>) => void;
}

export function createProfileFormHandlers({
  dispatchAccountForms,
  profileForm,
  passwordForm,
  runProfileUpdate,
  runPasswordChange,
}: ProfileFormHandlerDeps): ProfileFormHandlers {
  return {
    handleProfileChange: (event) =>
      dispatchAccountForms({
        type: "profile-field",
        field: event.target.name as "username" | "email",
        value: event.target.value,
      }),
    handleProfileSubmit: (event) => {
      event.preventDefault();
      if (!requireFields([["Username", profileForm.username, "username"]]))
        return;
      runProfileUpdate({ username: profileForm.username });
    },
    handlePasswordChange: (event) =>
      dispatchAccountForms({
        type: "password-field",
        field: event.target.name as keyof PasswordForm,
        value: event.target.value,
      }),
    handlePasswordSubmit: (event) => {
      event.preventDefault();
      if (
        !requireFields([
          [
            i18n.t("profileMsg.currentPassword"),
            passwordForm.currentPassword,
            "currentPassword",
          ],
          [i18n.t("profileMsg.newPassword"), passwordForm.password, "password"],
          [
            i18n.t("profileMsg.confirmPassword"),
            passwordForm.passwordConfirmation,
            "passwordConfirmation",
          ],
        ])
      )
        return;
      runPasswordChange(passwordForm);
    },
  };
}

export function buildEmailChangeRequest({
  username = "",
  email = "",
}: {
  username?: string;
  email?: string;
}) {
  return {
    prefill: {
      name: username,
      email,
      message: i18n.t("profileMsg.emailRequest", { username, email }),
    },
  };
}

export const canConfirmAccountDeletion = (
  password: string,
  confirmation: string,
): boolean => password.length > 0 && confirmation.trim() === "DELETE";
