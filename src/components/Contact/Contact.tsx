import { useState, type ChangeEvent, type FormEvent } from "react";
import { Link } from "react-router-dom";
import "./Contact.scss";
import FacebookIcon from "@mui/icons-material/Facebook";
import InstagramIcon from "@mui/icons-material/Instagram";
import LinkedInIcon from "@mui/icons-material/LinkedIn";
import MusicNoteIcon from "@mui/icons-material/MusicNote";

import { subscribeNewsletter } from "../../api/newsletterApi";
import { showToast } from "../../lib/toastStore";
import { requireEmail } from "../../lib/formValidation";

const Contact = () => {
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
      showToast("Successfully joined our mailing list!", "success");
      setFormData({ email: "" });
    } catch (err: unknown) {
      showToast(
        err && typeof err === "object" && "response" in err
          ? ((err as { response?: { data?: { message?: string } } }).response
              ?.data?.message ?? "Submission failed. Please try again.")
          : "Submission failed. Please try again.",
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
        <span>JOIN OUR MAILING LIST:</span>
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
              aria-label="Email address"
              autoComplete="email"
              maxLength={254}
              placeholder="Enter your e-mail..."
              value={formData.email}
              onChange={handleChange}
              required
            />

            <button type="submit" disabled={sending}>
              {sending ? "JOINING…" : "JOIN US"}
            </button>
          </form>
          {/* The API records consent with every sign-up, so say what it is
              agreeing to, as the newsletter dialog does. */}
          <p className="mailConsent">
            By joining, you agree to receive WRHSE marketing emails. Read our{" "}
            <Link to="/privacy">Privacy Policy</Link>.
          </p>
        </div>
        <div className="icons">
          <a
            href="https://www.instagram.com/wrhseglobal/"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="WRHSE on Instagram"
          >
            <InstagramIcon />
          </a>

          <a
            href="https://www.linkedin.com/company/wrhseglobal/"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="WRHSE on LinkedIn"
          >
            <LinkedInIcon />
          </a>

          <a
            href="https://www.tiktok.com/@wrhseglobal"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="WRHSE on TikTok"
          >
            <MusicNoteIcon />
          </a>

          <a
            href="https://www.facebook.com/profile.php?id=61594105418047"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="WRHSE on Facebook"
          >
            <FacebookIcon />
          </a>
        </div>
      </div>
    </div>
  );
};

export default Contact;
