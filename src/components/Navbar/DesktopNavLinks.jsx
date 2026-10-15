import { Link, useLocation } from "react-router-dom";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";

/** @param {{props: any}} param0 */
export default function DesktopNavLinks({ props }) {
  const {
    countryCode,
    flagFailed,
    setFlagFailed,
    areasMenuRef,
    areasMenuOpen,
    setAreasMenuOpen,
    setInfoMenuOpen,
    setAccountMenuOpen,
    areas,
    areasLoading,
    areasFailed,
    refetchAreas,
    closeAreasMenu,
    infoMenuRef,
    infoMenuOpen,
    infoLinks,
    closeInfoMenu,
  } = props;
  const location = useLocation();

  return (
    <div className="left">
      <div className="item">
        {!flagFailed && (
          <img
            src={`/flags/${countryCode}.png`}
            alt={countryCode.toUpperCase()}
            width={24}
            height={18}
            onError={() => setFlagFailed(true)}
          />
        )}
      </div>
      <div className="item areasMenuWrapper" ref={areasMenuRef}>
        <button
          type="button"
          className={`areasMenuTrigger${areasMenuOpen ? " areasMenuTriggerOpen" : ""}`}
          onClick={() => {
            setInfoMenuOpen(false);
            setAccountMenuOpen(false);
            setAreasMenuOpen((/** @type {boolean} */ previous) => !previous);
          }}
          aria-expanded={areasMenuOpen}
          aria-haspopup="true"
        >
          Shop
          <ExpandMoreIcon fontSize="small" className="areasMenuChevron" />
        </button>
        {areasMenuOpen && (
          <div className="areasMenu">
            {areas.length === 0 && areasLoading && (
              <p className="areasMenuStatus" role="status">
                Loading shop areas…
              </p>
            )}
            {areas.length === 0 && areasFailed && (
              <p className="areasMenuStatus" role="status">
                Couldn&apos;t load shop areas.{" "}
                <button
                  type="button"
                  className="mobileMenuRetry"
                  onClick={() => refetchAreas()}
                >
                  Retry
                </button>
              </p>
            )}
            {areas.map(
              (
                /** @type {{id: string | number, slug: string, name: string}} */ area,
              ) => {
                const path = `/area/${area.slug}`;
                const active = location.pathname === path;
                return (
                  <Link
                    key={area.id}
                    to={path}
                    className={`areasMenuLink${active ? " areasMenuLinkActive" : ""}`}
                    aria-current={active ? "page" : undefined}
                    onClick={closeAreasMenu}
                  >
                    {area.name}
                  </Link>
                );
              },
            )}
          </div>
        )}
      </div>
      <div className="item areasMenuWrapper" ref={infoMenuRef}>
        <button
          type="button"
          className={`areasMenuTrigger${infoMenuOpen ? " areasMenuTriggerOpen" : ""}`}
          onClick={() => {
            setAreasMenuOpen(false);
            setAccountMenuOpen(false);
            setInfoMenuOpen((/** @type {boolean} */ previous) => !previous);
          }}
          aria-expanded={infoMenuOpen}
          aria-haspopup="true"
          aria-label="Store information"
        >
          <span className="navInfoLabel">Store information</span>
          <span className="navInfoLabelShort">Info</span>
        </button>
        {infoMenuOpen && (
          <div className="areasMenu">
            {infoLinks.map(
              (/** @type {{to: string, label: string}} */ link) => {
                const active = location.pathname === link.to;
                return (
                  <Link
                    key={link.to}
                    to={link.to}
                    className={`areasMenuLink${active ? " areasMenuLinkActive" : ""}`}
                    aria-current={active ? "page" : undefined}
                    onClick={closeInfoMenu}
                  >
                    {link.label}
                  </Link>
                );
              },
            )}
            <Link
              to="/contact"
              className="areasMenuLink navInfoContact"
              onClick={closeInfoMenu}
            >
              Contact
            </Link>
          </div>
        )}
      </div>
      <div className="item navContactItem">
        <Link className="link" to="/contact">
          Contact
        </Link>
      </div>
    </div>
  );
}
