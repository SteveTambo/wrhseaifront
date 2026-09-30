// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import React, { useRef, useState } from "react";
import "./Contact.scss";
import FacebookIcon from "@mui/icons-material/Facebook";
import InstagramIcon from "@mui/icons-material/Instagram";
import LinkedInIcon from "@mui/icons-material/LinkedIn";
import MusicNoteIcon from "@mui/icons-material/MusicNote";

import { sendContactMessage } from "../../api/contactApi";
import { showToast } from "../../lib/toastStore";

const Contact = () => {
  const [formData, setFormData] = useState({
    email: "",
  });

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  // There is no newsletter service behind this site (the form used to post
  // to Netlify Forms, which this Cloudflare Worker deployment doesn't have,
  // so it got a 405 and still reported success). Sign-ups go to the team
  // through the contact endpoint, which emails them. One key per address
  // keeps a resend from arriving twice.
  const attemptRef = useRef(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const email = formData.email.trim();
    if (attemptRef.current?.email !== email) {
      attemptRef.current = { email, key: crypto.randomUUID() };
    }

    try {
      await sendContactMessage({
        name: "Mailing list sign-up",
        email,
        message: `Please add ${email} to the WRHSE mailing list.`,
        idempotencyKey: attemptRef.current.key,
      });
      attemptRef.current = null;
      showToast("Successfully joined our mailing list!", "success");
      setFormData({ email: "" });
    } catch (err) {
      showToast(
        err?.response?.data?.message || "Submission failed. Please try again.",
        "error",
      );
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

          <button type="submit">JOIN US</button>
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
