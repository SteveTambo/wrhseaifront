import { requireFields } from "../../lib/formValidation";

/**
 * @param {any} deps
 * @returns {{handleProfileChange: (event: any) => void, handleProfileSubmit: (event: any) => void, handlePasswordChange: (event: any) => void, handlePasswordSubmit: (event: any) => void}}
 */
export function createProfileFormHandlers({
  dispatchAccountForms,
  profileForm,
  passwordForm,
  runProfileUpdate,
  runPasswordChange,
}) {
  return {
    handleProfileChange: (event) =>
      dispatchAccountForms({
        type: "profile-field",
        field: event.target.name,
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
        field: event.target.name,
        value: event.target.value,
      }),
    handlePasswordSubmit: (event) => {
      event.preventDefault();
      if (
        !requireFields([
          ["Current password", passwordForm.currentPassword, "currentPassword"],
          ["New password", passwordForm.password, "password"],
          [
            "Confirm new password",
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

/** @param {{username?: string, email?: string}} profile */
export function buildEmailChangeRequest({ username = "", email = "" }) {
  return {
    prefill: {
      name: username,
      email,
      message: `Please change the email on my WRHSE account (username: ${username}) from ${email} to: `,
    },
  };
}

/** @param {string} password @param {string} confirmation */
export const canConfirmAccountDeletion = (password, confirmation) =>
  password.length > 0 && confirmation.trim() === "DELETE";
