import type { Dispatch, FormEvent, SetStateAction } from "react";
import { subscribeNewsletter } from "../../api/newsletterApi";
import { requireEmail } from "../../lib/formValidation";
import i18n from "../../i18n";
import { asApiError } from "../../lib/apiErrorMessage";

interface UseNewsletterSubmitOptions {
  email: string;
  interests: string[];
  sending: boolean;
  setSending: Dispatch<SetStateAction<boolean>>;
  setSent: Dispatch<SetStateAction<boolean>>;
  setError: Dispatch<SetStateAction<string>>;
}

export function useNewsletterSubmit({
  email,
  interests,
  sending,
  setSending,
  setSent,
  setError,
}: UseNewsletterSubmitOptions) {
  return async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (sending) return;
    const address = email.trim();
    if (!requireEmail([["Email", address, "newsletter-email"]], 0)) return;
    setSending(true);
    setError("");
    try {
      await subscribeNewsletter({ email: address, interests });
      setSent(true);
    } catch (error) {
      const apiError = asApiError(error);
      setError(
        apiError.response?.data?.message || i18n.t("newsletter.sendFailed"),
      );
    } finally {
      setSending(false);
    }
  };
}
