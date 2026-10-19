import type { ReactNode } from "react";
import i18n from "../../i18n";
import "../../i18n/lazy";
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
        {i18n.t("pagesText.legalLayout.backToWrhse")}
      </Link>
      <h1>{title}</h1>
      <p className="legalUpdated">
        {i18n.t("pagesText.legalLayout.lastUpdated")} {updated}
      </p>
      {children}
    </div>
  </div>
);

export default LegalLayout;
