import React, { useState } from "react";
import "./Contact.scss";
import FacebookIcon from "@mui/icons-material/Facebook";
import InstagramIcon from "@mui/icons-material/Instagram";
import TwitterIcon from "@mui/icons-material/Twitter";
import GoogleIcon from "@mui/icons-material/Google";
import PinterestIcon from "@mui/icons-material/Pinterest";

import { toast, ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";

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

      toast.success("Successfully joined our mailing list!");

      setFormData({
        email: "",
      });
    } catch (error) {
      toast.error("Submission failed. Please try again.");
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
            href="https://facebook.com/yourpage"
            target="_blank"
            rel="noopener noreferrer"
          >
            <FacebookIcon />
          </a>

          <a
            href="https://instagram.com/yourpage"
            target="_blank"
            rel="noopener noreferrer"
          >
            <InstagramIcon />
          </a>

          <a
            href="https://twitter.com/yourpage"
            target="_blank"
            rel="noopener noreferrer"
          >
            <TwitterIcon />
          </a>

          <a
            href="https://google.com"
            target="_blank"
            rel="noopener noreferrer"
          >
            <GoogleIcon />
          </a>

          <a
            href="https://pinterest.com/yourpage"
            target="_blank"
            rel="noopener noreferrer"
          >
            <PinterestIcon />
          </a>
        </div>
      </div>
      <ToastContainer position="top-right" autoClose={3000} />
    </div>
  );
};

export default Contact;
