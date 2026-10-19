import { useEffect, useState } from "react";
import { useTranslation } from "../../i18n";
import { Link, useLocation } from "react-router-dom";
import { Dialog } from "@mui/material";
import { Trans } from "react-i18next";
import { saveNewsletterState } from "../../api/newsletterApi";
import { useNewsletterInvitation } from "./useNewsletterInvitation";
import { useNewsletterSubmit } from "./useNewsletterSubmit";
import "./NewsletterDialog.scss";

// Must match MAILING_LIST_REWARD_POINTS in wrhseapi's lib/newsletter.ts.
const REWARD_POINTS = 50;

export default function NewsletterDialog() {
  const { t } = useTranslation();
  const interestLabels: Record<string, string> = {
    Mens: t("newsletter.interests.Mens"),
    Womens: t("newsletter.interests.Womens"),
    Kids: t("newsletter.interests.Kids"),
  };
  const { pathname } = useLocation();
  const eligible =
    pathname === "/" || /^\/(area|store|product)\//.test(pathname);
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [interests, setInterests] = useState<string[]>([]);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  useNewsletterInvitation(eligible, setOpen);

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

  const submit = useNewsletterSubmit({
    email,
    interests,
    sending,
    setSending,
    setSent,
    setError,
  });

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
          aria-label={t("newsletter.closeLabel")}
        >
          ×
        </button>
        <div className="newsletterContent">
          <p className="newsletterEyebrow">{t("newsletter.eyebrow")}</p>
          <h2 id="newsletter-title">
            {sent ? t("newsletter.sentTitle") : t("newsletter.title")}
          </h2>
          {sent ? (
            <div role="status">
              <p>{t("newsletter.subscribed")}</p>
              <p className="newsletterReward">
                {t("newsletter.rewardAdded", { points: REWARD_POINTS })}
              </p>
              <button className="newsletterSubmit" onClick={close}>
                {t("newsletter.continueShopping")}
              </button>
            </div>
          ) : (
            <>
              <p>{t("newsletter.intro")}</p>
              {/* Granted by the API once per email (lib/newsletter.ts). It
                  never says whether an email has an account, so neither
                  does this copy. */}
              <p className="newsletterReward">
                <Trans
                  i18nKey="newsletter.rewardOffer"
                  values={{ points: REWARD_POINTS }}
                  components={{ strong: <strong /> }}
                />
              </p>
              <form onSubmit={submit} noValidate>
                <label
                  className="newsletterEmailLabel"
                  htmlFor="newsletter-email"
                >
                  {t("newsletter.emailLabel")}
                </label>
                <input
                  id="newsletter-email"
                  type="email"
                  autoComplete="email"
                  placeholder={t("newsletter.emailPlaceholder")}
                  required
                  maxLength={254}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={sending}
                />
                <fieldset disabled={sending}>
                  <legend>
                    <Trans
                      i18nKey="newsletter.interestedIn"
                      components={{ optional: <span /> }}
                    />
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
                      {interestLabels[interest]}
                    </label>
                  ))}
                </fieldset>
                <p className="newsletterConsent">
                  <Trans
                    i18nKey="newsletter.consent"
                    components={{
                      privacy: <Link to="/privacy" onClick={close} />,
                    }}
                  />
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
                  {sending ? t("newsletter.sending") : t("newsletter.signUp")}
                </button>
              </form>
            </>
          )}
        </div>
        <div className="newsletterVisual">
          <img
            className="newsletterImage"
            src="/img/tile-events-soft.webp"
            alt={t("newsletter.imageAlt")}
          />
        </div>
      </div>
    </Dialog>
  );
}
