// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import React, { useState } from "react";
import "./Contact.scss";
import FacebookIcon from "@mui/icons-material/Facebook";
import InstagramIcon from "@mui/icons-material/Instagram";
import LinkedInIcon from "@mui/icons-material/LinkedIn";
import MusicNoteIcon from "@mui/icons-material/MusicNote";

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

  const encode = (data) => {
    return Object.keys(data)
      .map(
        (key) => encodeURIComponent(key) + "=" + encodeURIComponent(data[key]),
      )
      .join("&");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    try {
      await fetch("/", {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: encode({
          "form-name": "newsletter",
          ...formData,
        }),
      });

      showToast("Successfully joined our mailing list!", "success");

      setFormData({
        email: "",
      });
    } catch {
      showToast("Submission failed. Please try again.", "error");
    }
  };

  return (
    <div className="contact">
      {" "}
      <div className="wrapper">
        {" "}
        <span>JOIN OUR MAILING LIST:</span>
        <form
          name="newsletter"
          method="POST"
          data-netlify="true"
          onSubmit={handleSubmit}
          className="mail"
        >
          <input type="hidden" name="form-name" value="newsletter" />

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
