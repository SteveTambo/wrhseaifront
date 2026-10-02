// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Dialog } from "@mui/material";
import { subscribeNewsletter } from "../../api/newsletterApi";
import "./NewsletterDialog.scss";

const DELAY = 20000;
const COOLDOWN = 7 * 24 * 60 * 60 * 1000;
const STORAGE_KEY = "wrhse.newsletter.v1";
const SESSION_KEY = "wrhse.newsletter.shown";

function readState() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
  } catch {
    return {};
  }
}

function saveState(value) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
  } catch {
    /* Private browsing can disable storage. */
  }
}

export default function NewsletterDialog() {
  const { pathname } = useLocation();
  const eligible =
    pathname === "/" || /^\/(area|store|product)\//.test(pathname);
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [interests, setInterests] = useState([]);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const shown = useRef(false);

  useEffect(() => {
    if (!eligible || shown.current) return;
    const state = readState();
    if (state.subscribed || Date.now() - (state.dismissedAt || 0) < COOLDOWN)
      return;
    try {
      if (sessionStorage.getItem(SESSION_KEY)) return;
    } catch {
      /* Optional storage. */
    }
    // Count only visible browsing time. Navigation to a non-shopping page resets it.
    let remaining = DELAY;
    let started = 0;
    let timer;
    const show = () => {
      if (document.querySelector('[role="dialog"], [aria-modal="true"]')) {
        remaining = 1000;
        resume();
        return;
      }
      shown.current = true;
      try {
        sessionStorage.setItem(SESSION_KEY, "1");
      } catch {
        /* Optional storage. */
      }
      setOpen(true);
    };
    const resume = () => {
      if (document.hidden) return;
      started = Date.now();
      timer = window.setTimeout(show, remaining);
    };
    const visibility = () => {
      window.clearTimeout(timer);
      if (document.hidden)
        remaining = Math.max(0, remaining - (Date.now() - started));
      else resume();
    };
    resume();
    document.addEventListener("visibilitychange", visibility);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [eligible]);

  const close = () => {
    if (!sent) saveState({ dismissedAt: Date.now() });
    setOpen(false);
  };

  const submit = async (event) => {
    event.preventDefault();
    if (sending) return;
    const address = email.trim();
    setSending(true);
    setError("");
    try {
      await subscribeNewsletter({
        email: address,
        interests,
      });
      saveState({ subscribed: true });
      setSent(true);
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          "Could not send your signup. Please try again.",
      );
    } finally {
      setSending(false);
    }
  };

  if (!open || !eligible) return null;

  return (
    <Dialog
      open={open && eligible}
      onClose={close}
      maxWidth={false}
      aria-labelledby="newsletter-title"
      className="newsletterDialog"
    >
      <div className="newsletterLayout">
        <button
          type="button"
          className="newsletterClose"
          onClick={close}
          aria-label="Close newsletter dialog"
        >
          ×
        </button>
        <div className="newsletterContent">
          <p className="newsletterEyebrow">THE WRHSE EDIT</p>
          <h2 id="newsletter-title">
            {sent ? "You're on the list." : "Stay ahead of the drop."}
          </h2>
          {sent ? (
            <div role="status">
              <p>
                You're subscribed to the WRHSE newsletter. Look out for new
                arrivals, releases and more.
              </p>
              <button className="newsletterSubmit" onClick={close}>
                CONTINUE SHOPPING
              </button>
            </div>
          ) : (
            <>
              <p>
                Sign up for our newsletter and stay up to date on new arrivals,
                merchandise, events and more.
              </p>
              <form onSubmit={submit}>
                <label
                  className="newsletterEmailLabel"
                  htmlFor="newsletter-email"
                >
                  Email address
                </label>
                <input
                  id="newsletter-email"
                  type="email"
                  autoComplete="email"
                  placeholder="Email"
                  required
                  maxLength={254}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={sending}
                />
                <fieldset disabled={sending}>
                  <legend>
                    I'm interested in <span>(optional)</span>
                  </legend>
                  {["Mens", "Womens", "Kids"].map((interest) => (
                    <label key={interest}>
                      <input
                        type="checkbox"
                        checked={interests.includes(interest)}
                        onChange={(e) =>
                          setInterests((current) =>
                            e.target.checked
                              ? [...current, interest]
                              : current.filter((item) => item !== interest),
                          )
                        }
                      />
                      {interest}
                    </label>
                  ))}
                </fieldset>
                <p className="newsletterConsent">
                  By signing up, you agree to receive WRHSE marketing emails.
                  Read our{" "}
                  <Link to="/privacy" onClick={close}>
                    Privacy Policy
                  </Link>
                  .
                </p>
                {error && (
                  <p className="newsletterError" role="alert">
                    {error}
                  </p>
                )}
                <button
                  type="submit"
                  className="newsletterSubmit"
                  disabled={sending}
                >
                  {sending ? "SENDING…" : "SIGN ME UP"}
                </button>
              </form>
            </>
          )}
        </div>
        <img
          className="newsletterImage"
          src="/img/tile-merchandise.jpg"
          alt="WRHSE merchandise"
        />
      </div>
    </Dialog>
  );
}
