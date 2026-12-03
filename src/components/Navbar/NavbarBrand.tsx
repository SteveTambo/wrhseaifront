import { Link } from "react-router-dom";
import { useTranslation } from "../../i18n";
import { prefetchRouteOnIntent } from "../../lib/routePrefetch";

export default function NavbarBrand() {
  const { t } = useTranslation();

  return (
    <div className="center">
      <div className="logoLockup">
        <Link className="link" to="/" {...prefetchRouteOnIntent("/")}>
          WRHSE
        </Link>
        <span className="devnetBadge" title={t("nav.betaTitle")}>
          {t("nav.beta")}
        </span>
      </div>
    </div>
  );
}
