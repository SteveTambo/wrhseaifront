// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import React, { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { sendContactMessage } from "../../api/contactApi";
import useDocumentMeta from "../../hooks/useDocumentMeta";
import "./Contact.scss";

// The address the server falls back to in its error message, and the one
// shown below the form. Kept here so the page has something to offer when
// the form itself can't get through — a contact page whose only route to
// support is a form that just failed isn't a contact page.
const SUPPORT_EMAIL = "main@habixgroup.top";

const EMPTY = { name: "", email: "", message: "" };

// A page can open Contact with a message already drafted, by passing
// { prefill: { name, email, message } } as router state — Profile's "Request
// an email change" does. Only those three string fields are taken.
function initialForm(state) {
  const prefill = state?.prefill || {};
  const pick = (key) => (typeof prefill[key] === "string" ? prefill[key] : "");
  return {
    ...EMPTY,
    name: pick("name"),
    email: pick("email"),
    message: pick("message"),
  };
}

const Contact = () => {
  const location = useLocation();
  const [form, setForm] = useState(() => initialForm(location.state));
  const [sending, setSending] = useState(false);
  // Inline rather than a toast: a corner notification about a field the
  // user is currently looking at is easy to miss. Success replaces the
  // form entirely (below), so it doesn't need the same treatment.
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  useDocumentMeta({
    title: "Contact",
    description: "Get in touch with the WRHSE team.",
    path: "/contact",
  });

  const handleChange = (e) => {
    if (error) setError("");
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  // One key per message, reused when the same message is resent after a
  // failure: if the first attempt actually landed and only the response
  // was lost, the server recognises the resend instead of storing it and
  // emailing support twice. Replaced as soon as the message is edited,
  // and cleared once it's sent.
  const submitAttemptRef = React.useRef(null); // { snapshot, key }

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (sending) return;

    if (!form.name.trim() || !form.email.trim() || !form.message.trim()) {
      setError("Please fill in all three fields.");
      return;
    }

    const snapshot = JSON.stringify(form);
    if (submitAttemptRef.current?.snapshot !== snapshot) {
      submitAttemptRef.current = { snapshot, key: crypto.randomUUID() };
    }

    setError("");
    setSending(true);
    try {
      await sendContactMessage({
        ...form,
        idempotencyKey: submitAttemptRef.current.key,
      });
      submitAttemptRef.current = null;
      setSent(true);
      setForm(EMPTY);
    } catch (err) {
      setError(
        err?.response?.data?.message ||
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
          // Replaces the form rather than sitting above it: leaving a
          // filled-in form on screen after a successful send invites a
          // second submit of the same message.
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
              <label className="contactField">
                <span>Your name</span>
                <input
                  name="name"
                  type="text"
                  value={form.name}
                  onChange={handleChange}
                  autoComplete="name"
                  maxLength={120}
                />
              </label>

              <label className="contactField">
                <span>Your email</span>
                <input
                  name="email"
                  type="email"
                  value={form.email}
                  onChange={handleChange}
                  autoComplete="email"
                  inputMode="email"
                />
              </label>

              <label className="contactField">
                <span>
                  Message
                  <em className="contactCharCount">
                    {form.message.length}/5000
                  </em>
                </span>
                <textarea
                  name="message"
                  rows={6}
                  value={form.message}
                  onChange={handleChange}
                  maxLength={5000}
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
                {sending ? "Sending…" : "Send message"}
              </button>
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
