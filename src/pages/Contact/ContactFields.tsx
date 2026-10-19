import type { ChangeEvent } from "react";
import { useTranslation } from "../../i18n";

export interface ContactFormValues {
  name: string;
  email: string;
  message: string;
}

interface ContactFieldsProps {
  form: ContactFormValues;
  error: string;
  sending: boolean;
  onChange: (
    event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => void;
}

export default function ContactFields({
  form,
  error,
  sending,
  onChange,
}: ContactFieldsProps) {
  const { t } = useTranslation();
  return (
    <>
      <label className="contactField">
        <span>{t("contactPage.yourName")}</span>
        <input
          name="name"
          type="text"
          value={form.name}
          onChange={onChange}
          autoComplete="name"
          maxLength={120}
          required
          disabled={sending}
        />
      </label>

      <label className="contactField">
        <span>{t("contactPage.yourEmail")}</span>
        <input
          name="email"
          type="email"
          value={form.email}
          onChange={onChange}
          autoComplete="email"
          inputMode="email"
          required
          disabled={sending}
        />
      </label>

      <label className="contactField">
        <span>
          {t("contactPage.message")}
          <em className="contactCharCount">{form.message.length}/5000</em>
        </span>
        <textarea
          name="message"
          rows={6}
          value={form.message}
          onChange={onChange}
          maxLength={5000}
          required
          disabled={sending}
        />
      </label>

      {error && (
        <p className="contactError" role="alert">
          {error}
        </p>
      )}

      <button
        type="submit"
        className="contactBtn contactBtn--primary contactSubmit"
        disabled={sending}
      >
        {sending ? t("contactPage.sending") : t("contactPage.send")}
      </button>
    </>
  );
}
