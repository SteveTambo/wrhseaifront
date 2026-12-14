import { Link, useLocation } from "react-router-dom";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import FavoriteBorderOutlinedIcon from "@mui/icons-material/FavoriteBorderOutlined";
import type { Dispatch, RefObject, SetStateAction } from "react";
import type { Area } from "../../api/marketplaceApi";
import { useTranslation } from "../../i18n";
import { prefetchRouteOnIntent } from "../../lib/routePrefetch";

interface InfoLink {
  to: string;
  label: string;
}

interface MenuLinksProps {
  links: InfoLink[];
  onNavigate: () => void;
  includeContact?: boolean;
}

function MenuLinks({
  links,
  onNavigate,
  includeContact = false,
}: MenuLinksProps) {
  const { t } = useTranslation();
  const location = useLocation();
  return (
    <>
      {links.map(({ to, label }) => {
        const active = location.pathname === to;
        return (
          <Link
            key={to}
            to={to}
            className={`areasMenuLink${active ? " areasMenuLinkActive" : ""}`}
            aria-current={active ? "page" : undefined}
            onClick={onNavigate}
            {...prefetchRouteOnIntent(to)}
          >
            {label}
          </Link>
        );
      })}
      {includeContact && (
        <>
          <Link
            to="/contact"
            className="areasMenuLink navInfoContact"
            onClick={onNavigate}
            {...prefetchRouteOnIntent("/contact")}
          >
            {t("nav.contact")}
          </Link>
          <Link
            to="/status"
            className="areasMenuLink navInfoStatus"
            onClick={onNavigate}
            {...prefetchRouteOnIntent("/status")}
          >
            {t("nav.analytics")}
          </Link>
        </>
      )}
    </>
  );
}

interface DesktopNavLinksProps {
  countryCode: string;
  flagFailed: boolean;
  setFlagFailed: (failed: boolean) => void;
  areasMenuRef: RefObject<HTMLDivElement | null>;
  areasMenuOpen: boolean;
  setAreasMenuOpen: Dispatch<SetStateAction<boolean>>;
  setInfoMenuOpen: Dispatch<SetStateAction<boolean>>;
  setAccountMenuOpen: Dispatch<SetStateAction<boolean>>;
  areas: Area[];
  areasLoading: boolean;
  areasFailed: boolean;
  refetchAreas: () => unknown;
  closeAreasMenu: () => void;
  infoMenuRef: RefObject<HTMLDivElement | null>;
  infoMenuOpen: boolean;
  infoLinks: InfoLink[];
  closeInfoMenu: () => void;
}

export default function DesktopNavLinks({
  props,
}: {
  props: DesktopNavLinksProps;
}) {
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
  const { t } = useTranslation();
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
      <Link
        className="mobileWishlistShortcut"
        to="/account/wishlist"
        aria-label={t("nav.wishlist")}
        title={t("nav.wishlist")}
        {...prefetchRouteOnIntent("/account/wishlist")}
      >
        <FavoriteBorderOutlinedIcon aria-hidden="true" />
      </Link>
      <div
        className="item areasMenuWrapper"
        ref={areasMenuRef as React.Ref<HTMLDivElement>}
      >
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
          {t("nav.shop")}
          <ExpandMoreIcon fontSize="small" className="areasMenuChevron" />
        </button>
        {areasMenuOpen && (
          <div className="areasMenu">
            {areas.length === 0 && areasLoading && (
              <div className="areasMenuLoading" role="status" aria-busy="true">
                <p className="areasMenuStatus">{t("nav.loadingAreas")}</p>
                <div className="areasMenuLoadingSkeletons" aria-hidden="true">
                  {[0, 1, 2].map((row) => (
                    <span key={row} className="areasMenuSkeletonLine" />
                  ))}
                </div>
              </div>
            )}
            {areas.length === 0 && areasFailed && (
              <p className="areasMenuStatus" role="status">
                {t("nav.areasLoadError")}{" "}
                <button
                  type="button"
                  className="mobileMenuRetry"
                  onClick={() => refetchAreas()}
                >
                  {t("nav.retry")}
                </button>
              </p>
            )}
            <MenuLinks
              links={areas.map((area) => ({
                to: `/area/${area.slug}`,
                label: area.name,
              }))}
              onNavigate={closeAreasMenu}
            />
          </div>
        )}
      </div>
      <div
        className="item areasMenuWrapper"
        ref={infoMenuRef as React.Ref<HTMLDivElement>}
      >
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
          aria-label={t("nav.storeInformation")}
        >
          <span className="navInfoLabel">{t("nav.storeInformation")}</span>
          <span className="navInfoLabelShort">{t("nav.info")}</span>
        </button>
        {infoMenuOpen && (
          <div className="areasMenu">
            <MenuLinks
              links={infoLinks}
              onNavigate={closeInfoMenu}
              includeContact
            />
          </div>
        )}
      </div>
      <div className="item navContactItem">
        <Link
          className="link"
          to="/contact"
          {...prefetchRouteOnIntent("/contact")}
        >
          {t("nav.contact")}
        </Link>
      </div>
      <div className="item navStatusItem">
        <Link
          className="link"
          to="/status"
          {...prefetchRouteOnIntent("/status")}
        >
          {t("nav.analytics")}
        </Link>
      </div>
    </div>
  );
}
