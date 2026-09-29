// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import React from "react";
import { Link } from "react-router-dom";
import "./Legal.scss";

// Shared layout for Terms, Privacy and EULA.
const LegalLayout = ({ title, updated, children }) => (
  <div className="legalPage">
    <div className="legalContainer">
      <Link to="/" className="legalBack">
        ← Back to WRHSE
      </Link>
      <h1>{title}</h1>
      <p className="legalUpdated">Last updated {updated}</p>
      {children}
    </div>
  </div>
);

export default LegalLayout;
