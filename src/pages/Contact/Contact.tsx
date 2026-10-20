import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ChangeEvent,
  type FormEvent,
} from "react";
import { useTranslation } from "../../i18n";
import { Link, useLocation } from "react-router-dom";
import { Trans } from "react-i18next";
import { sendContactMessage } from "../../api/contactApi";
import useDocumentMeta from "../../hooks/useDocumentMeta";
import { requireEmail } from "../../lib/formValidation";
import ContactFields, { type ContactFormValues } from "./ContactFields";
import "./Contact.scss";

const SUPPORT_EMAIL = "main@habixgroup.top";
const EMPTY: ContactFormValues = { name: "", email: "", message: "" };

interface ContactLocationState {
  prefill?: Partial<ContactFormValues>;
}

interface SubmitAttempt {
  snapshot: string;
  key: string;
}

function initialForm(state: ContactLocationState | null): ContactFormValues {
  const prefill = state?.prefill || {};
  const pick = (key: keyof ContactFormValues) =>
    typeof prefill[key] === "string" ? prefill[key]! : "";
  return {
    ...EMPTY,
    name: pick("name"),
    email: pick("email"),
    message: pick("message"),
  };
}

function responseMessage(error: unknown): string | null {
  const message = (error as { response?: { data?: { message?: unknown } } })
    ?.response?.data?.message;
  return typeof message === "string" ? message : null;
}

const subscribeNever = () => () => {};
const noNavigationState = () => null;

const Contact = () => {
  const { t } = useTranslation();
  const location = useLocation();
  // A reload keeps the last navigation's state (history.state), which the
  // server never saw. While hydrating, React reads the server snapshot (no
  // state) so the first render matches the HTML; the real state follows.
  const navigationState = useSyncExternalStore(
    subscribeNever,
    () => location.state as ContactLocationState | null,
    noNavigationState,
  );
  const [form, setForm] = useState(() => initialForm(navigationState));
  const seededFromRef = useRef(navigationState);
  useEffect(() => {
    if (!navigationState || seededFromRef.current) return;
    seededFromRef.current = navigationState;
    setForm(initialForm(navigationState));
  }, [navigationState]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const submitAttemptRef = useRef<SubmitAttempt | null>(null);

  useDocumentMeta({
    title: "Contact",
    description: "Get in touch with the WRHSE team.",
    path: "/contact",
  });

  const handleChange = (
    event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    const { name, value } = event.target;
    if (error) setError("");
    if (name === "name" || name === "email" || name === "message") {
      setForm((previous) => ({ ...previous, [name]: value }));
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (sending) return;

    const fields: Array<[string, string, string]> = [
      [t("contactPage.yourName"), form.name, "name"],
      [t("contactPage.yourEmail"), form.email, "email"],
      [t("contactPage.message"), form.message, "message"],
    ];
    if (!requireEmail(fields, 1)) {
      setError(
        fields.some(([, value]) => !value.trim())
          ? t("contactPage.fillAll")
          : t("contactPage.invalidEmail"),
      );
      return;
    }

    const snapshot = JSON.stringify(form);
    let attempt = submitAttemptRef.current;
    if (!attempt || attempt.snapshot !== snapshot) {
      attempt = { snapshot, key: crypto.randomUUID() };
      submitAttemptRef.current = attempt;
    }

    setError("");
    setSending(true);
    try {
      await sendContactMessage({ ...form, idempotencyKey: attempt.key });
      submitAttemptRef.current = null;
      setSent(true);
      setForm(EMPTY);
    } catch (caught: unknown) {
      setError(
        responseMessage(caught) ||
          t("contactPage.sendFailed", { email: SUPPORT_EMAIL }),
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="contactPage">
      <div className="contactCard">
        {sent ? (
          <div className="contactSuccess">
            <h1>{t("contactPage.sentTitle")}</h1>
            <p>{t("contactPage.sentBody")}</p>
            <div className="contactSuccessActions">
              <Link to="/" className="contactBtn contactBtn--primary">
                {t("contactPage.backToMarketplace")}
              </Link>
              <button
                type="button"
                className="contactBtn contactBtn--ghost"
                onClick={() => setSent(false)}
              >
                {t("contactPage.sendAnother")}
              </button>
            </div>
          </div>
        ) : (
          <>
            <header className="contactHead">
              <h1>{t("contactPage.title")}</h1>
              <p>{t("contactPage.intro")}</p>
            </header>

            <form onSubmit={handleSubmit} noValidate>
              <ContactFields
                form={form}
                onChange={handleChange}
                error={error}
                sending={sending}
              />
            </form>

            <p className="contactFallback">
              <Trans
                i18nKey="contactPage.emailDirectly"
                values={{ email: SUPPORT_EMAIL }}
                // Trans fills the anchor with the translated address.
                // eslint-disable-next-line jsx-a11y/anchor-has-content
                components={{ email: <a href={`mailto:${SUPPORT_EMAIL}`} /> }}
              />
            </p>
          </>
        )}
      </div>
    </div>
  );
};

export default Contact;
