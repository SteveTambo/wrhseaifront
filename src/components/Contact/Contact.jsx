// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import React, { useState } from "react";
import "./Contact.scss";
import FacebookIcon from "@mui/icons-material/Facebook";
import InstagramIcon from "@mui/icons-material/Instagram";
import LinkedInIcon from "@mui/icons-material/LinkedIn";
import MusicNoteIcon from "@mui/icons-material/MusicNote";

import { subscribeNewsletter } from "../../api/newsletterApi";
import { showToast } from "../../lib/toastStore";

const Contact = () => {
  const [formData, setFormData] = useState({
    email: "",
  });
  const [sending, setSending] = useState(false);

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (sending) return;
    const email = formData.email.trim();
    setSending(true);
    try {
      await subscribeNewsletter({ email, source: "mailing-list-form" });
      showToast("Successfully joined our mailing list!", "success");
      setFormData({ email: "" });
    } catch (err) {
      showToast(
        err?.response?.data?.message || "Submission failed. Please try again.",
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
        <form name="newsletter" onSubmit={handleSubmit} className="mail">
          <input
            type="email"
            name="email"
            placeholder="Enter your e-mail..."
            value={formData.email}
            onChange={handleChange}
            required
          />

          <button type="submit" disabled={sending}>
            {sending ? "JOINING…" : "JOIN US"}
          </button>
        </form>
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
