import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import "./Legal.scss";

interface LegalLayoutProps {
  title: string;
  updated: string;
  children: ReactNode;
}

// Shared layout for Terms, Privacy and EULA.
const LegalLayout = ({ title, updated, children }: LegalLayoutProps) => (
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
