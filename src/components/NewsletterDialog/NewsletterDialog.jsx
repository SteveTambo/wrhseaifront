// @ts-nocheck
import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Dialog } from "@mui/material";
import {
  newsletterDismissed,
  saveNewsletterState,
  subscribeNewsletter,
} from "../../api/newsletterApi";
import { requireEmail } from "../../lib/formValidation";
import "./NewsletterDialog.scss";

const DELAY = 20000;
// Must match MAILING_LIST_REWARD_POINTS in wrhseapi's lib/newsletter.ts.
const REWARD_POINTS = 50;
const SESSION_KEY = "wrhse.newsletter.shown";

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
    if (newsletterDismissed()) return;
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
      // The footer form or another tab may have settled it during the countdown.
      if (newsletterDismissed()) return;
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
    if (!sent) saveNewsletterState({ dismissedAt: Date.now() });
    setOpen(false);
  };

  // Leaving with Back while it is open counts as a dismissal, so it can't
  // reappear when the buyer returns to a shopping page.
  useEffect(() => {
    if (open && !eligible) close();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eligible]);

  const submit = async (event) => {
    event.preventDefault();
    if (sending) return;
    const address = email.trim();
    if (!requireEmail([["Email", address, "newsletter-email"]], 0)) return;
    setSending(true);
    setError("");
    try {
      await subscribeNewsletter({
        email: address,
        interests,
      });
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

  if (!open) return null;

  return (
    <Dialog
      open={open}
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
              <p className="newsletterReward">
                If this email has a WRHSE account, we&apos;ve added{" "}
                {REWARD_POINTS} reward points to it.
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
              {/* Granted by the API once per email (lib/newsletter.ts). It
                  never says whether an email has an account, so neither
                  does this copy. */}
              <p className="newsletterReward">
                Use the email of your WRHSE account and get{" "}
                <strong>{REWARD_POINTS} reward points</strong>.
              </p>
              <form onSubmit={submit} noValidate>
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
        <div className="newsletterVisual">
          <img
            className="newsletterImage"
            src="/img/tile-merchandise-color.jpg"
            alt="WRHSE merchandise"
          />
        </div>
      </div>
    </Dialog>
  );
}
