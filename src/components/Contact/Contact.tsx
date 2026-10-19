import { useState, type ChangeEvent, type FormEvent } from "react";
import { useTranslation } from "../../i18n";
import { Link } from "react-router-dom";
import { Trans } from "react-i18next";
import "./Contact.scss";
import FacebookIcon from "@mui/icons-material/Facebook";
import InstagramIcon from "@mui/icons-material/Instagram";
import LinkedInIcon from "@mui/icons-material/LinkedIn";
import MusicNoteIcon from "@mui/icons-material/MusicNote";

import { subscribeNewsletter } from "../../api/newsletterApi";
import { showToast } from "../../lib/toastStore";
import { requireEmail } from "../../lib/formValidation";

const Contact = () => {
  const { t } = useTranslation();
  const [formData, setFormData] = useState({
    email: "",
  });
  const [sending, setSending] = useState(false);

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (sending) return;
    const email = formData.email.trim();
    if (!requireEmail([["Email", email, "email"]], 0)) return;
    setSending(true);
    try {
      await subscribeNewsletter({ email, source: "mailing-list-form" });
      showToast(t("mailingList.joined"), "success");
      setFormData({ email: "" });
    } catch (err: unknown) {
      showToast(
        err && typeof err === "object" && "response" in err
          ? ((err as { response?: { data?: { message?: string } } }).response
              ?.data?.message ?? t("mailingList.failed"))
          : t("mailingList.failed"),
        "error",
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="contact">
      {" "}
      <div className="wrapper">
        {" "}
        <span>{t("mailingList.heading")}</span>
        <div className="mailSignup">
          <form
            name="newsletter"
            onSubmit={handleSubmit}
            className="mail"
            noValidate
          >
            <input
              type="email"
              name="email"
              aria-label={t("mailingList.emailLabel")}
              autoComplete="email"
              maxLength={254}
              placeholder={t("mailingList.placeholder")}
              value={formData.email}
              onChange={handleChange}
              required
            />

            <button type="submit" disabled={sending}>
              {sending ? t("mailingList.joining") : t("mailingList.join")}
            </button>
          </form>
          {/* The API records consent with every sign-up, so say what it is
              agreeing to, as the newsletter dialog does. */}
          <p className="mailConsent">
            <Trans
              i18nKey="mailingList.consent"
              components={{ privacy: <Link to="/privacy" /> }}
            />
          </p>
        </div>
        <div className="icons">
          <a
            href="https://www.instagram.com/wrhseglobal/"
            target="_blank"
            rel="noopener noreferrer"
            aria-label={t("mailingList.instagram")}
          >
            <InstagramIcon />
          </a>

          <a
            href="https://www.linkedin.com/company/wrhseglobal/"
            target="_blank"
            rel="noopener noreferrer"
            aria-label={t("mailingList.linkedin")}
          >
            <LinkedInIcon />
          </a>

          <a
            href="https://www.tiktok.com/@wrhseglobal"
            target="_blank"
            rel="noopener noreferrer"
            aria-label={t("mailingList.tiktok")}
          >
            <MusicNoteIcon />
          </a>

          <a
            href="https://www.facebook.com/profile.php?id=61594105418047"
            target="_blank"
            rel="noopener noreferrer"
            aria-label={t("mailingList.facebook")}
          >
            <FacebookIcon />
          </a>
        </div>
      </div>
    </div>
  );
};

export default Contact;
