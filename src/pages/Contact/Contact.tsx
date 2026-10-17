import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { Link, useLocation } from "react-router-dom";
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

const Contact = () => {
  const location = useLocation();
  const navigationState = location.state as ContactLocationState | null;
  const [form, setForm] = useState(() => initialForm(navigationState));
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
      ["Your name", form.name, "name"],
      ["Your email", form.email, "email"],
      ["Message", form.message, "message"],
    ];
    if (!requireEmail(fields, 1)) {
      setError(
        fields.some(([, value]) => !value.trim())
          ? "Please fill in all three fields."
          : "Enter a valid email address.",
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
          `Could not send your message. Please email ${SUPPORT_EMAIL} directly.`,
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
            <h1>Message sent</h1>
            <p>
              Thanks for reaching out. We&apos;ll come back to you at the
              address you gave us.
            </p>
            <div className="contactSuccessActions">
              <Link to="/" className="contactBtn contactBtn--primary">
                Back to the marketplace
              </Link>
              <button
                type="button"
                className="contactBtn contactBtn--ghost"
                onClick={() => setSent(false)}
              >
                Send another
              </button>
            </div>
          </div>
        ) : (
          <>
            <header className="contactHead">
              <h1>Contact us</h1>
              <p>
                A question about an order, a problem with a delivery, or you
                want to sell on WRHSE. This reaches us either way.
              </p>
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
              Or email us directly at{" "}
              <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.
            </p>
          </>
        )}
      </div>
    </div>
  );
};

export default Contact;
