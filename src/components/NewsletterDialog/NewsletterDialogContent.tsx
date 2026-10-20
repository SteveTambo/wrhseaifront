import { Dialog } from "@mui/material";
import { Trans } from "react-i18next";
import { Link } from "react-router-dom";
import { useTranslation } from "../../i18n";

interface NewsletterDialogContentProps {
  sent: boolean;
  close: () => void;
  email: string;
  setEmail: (value: string) => void;
  interests: string[];
  setInterests: (update: (current: string[]) => string[]) => void;
  sending: boolean;
  error: string;
  submit: (event: React.FormEvent<HTMLFormElement>) => void;
  interestLabels: Record<string, string>;
}

const REWARD_POINTS = 50;

export default function NewsletterDialogContent({
  sent,
  close,
  email,
  setEmail,
  interests,
  setInterests,
  sending,
  error,
  submit,
  interestLabels,
}: NewsletterDialogContentProps) {
  const { t } = useTranslation();

  return (
    <Dialog
      open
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
                  onChange={(event) => setEmail(event.target.value)}
                  disabled={sending}
                />
                <fieldset disabled={sending}>
                  <legend>
                    <Trans
                      i18nKey="newsletter.interestedIn"
                      components={{ optional: <span /> }}
                    />
                  </legend>
                  {(["Mens", "Womens", "Kids"] as const).map((interest) => (
                    <label key={interest}>
                      <input
                        type="checkbox"
                        checked={interests.includes(interest)}
                        onChange={(event) =>
                          setInterests((current) =>
                            event.target.checked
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
