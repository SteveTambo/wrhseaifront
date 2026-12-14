import { Suspense, useState } from "react";
import { NavLink, Navigate, Outlet } from "react-router-dom";
import SmartToyOutlinedIcon from "@mui/icons-material/SmartToyOutlined";
import ForumOutlinedIcon from "@mui/icons-material/ForumOutlined";
import AutoAwesomeOutlinedIcon from "@mui/icons-material/AutoAwesomeOutlined";
import MenuBookOutlinedIcon from "@mui/icons-material/MenuBookOutlined";
import ShoppingBagOutlinedIcon from "@mui/icons-material/ShoppingBagOutlined";
import ConfirmationNumberOutlinedIcon from "@mui/icons-material/ConfirmationNumberOutlined";
import MenuOpenOutlinedIcon from "@mui/icons-material/MenuOpenOutlined";
import MenuOutlinedIcon from "@mui/icons-material/MenuOutlined";
import { useSelector } from "react-redux";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import { selectCurrentUser } from "../../redux/authSlice";
import { StoreSetupPanelFallback } from "../StoreSetup/StoreSetupFallback";
import "../../components/MerchantSidebar/MerchantSidebar.scss";
import "../StoreSetup/MerchantDocs.scss";
import "./CustomerWorkspace.scss";

const sections = [
  {
    path: "agents",
    icon: SmartToyOutlinedIcon,
    label: "pagesText.merchantSidebar.aiAgents",
  },
  {
    path: "messages",
    icon: ForumOutlinedIcon,
    label: "pagesText.merchantSidebar.messages",
  },
  {
    path: "docs",
    icon: MenuBookOutlinedIcon,
    label: "pagesText.merchantSidebar.docs",
  },
  {
    path: "whats-new",
    icon: AutoAwesomeOutlinedIcon,
    label: "customerWorkspace.whatsNewTab",
  },
  {
    path: "orders",
    icon: ShoppingBagOutlinedIcon,
    label: "customerWorkspace.ordersTab",
  },
  {
    path: "tickets",
    icon: ConfirmationNumberOutlinedIcon,
    label: "customerWorkspace.ticketsTab",
  },
] as const;

export default function CustomerWorkspace({
  previewMode = false,
}: {
  previewMode?: boolean;
}) {
  const { t } = useTranslation();
  const user = useSelector(selectCurrentUser);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  if (!previewMode && user?.accountMode !== "CONSUMER") {
    return <Navigate to="/account/store" replace />;
  }
  const basePath = previewMode
    ? "/customer-workspace-preview"
    : "/account/customer";
  const visibleSections = previewMode
    ? sections.filter(
        ({ path }) =>
          path !== "orders" && path !== "tickets" && path !== "whats-new",
      )
    : sections;

  return (
    <main
      className={`customerWorkspace${sidebarCollapsed ? " customerWorkspace--sidebarCollapsed" : ""}`}
      aria-labelledby="customer-workspace-title"
    >
      <header className="customerWorkspaceHeader">
        <div>
          <span className="merchantDocsEyebrow">
            {t("pagesText.merchantSidebar.workspace")}
          </span>
          <h1 id="customer-workspace-title">
            {t("customerWorkspace.workspace")}
          </h1>
        </div>
      </header>
      <div className="customerWorkspaceBody">
        <aside
          className={`merchantSidebar customerWorkspaceSidebar${sidebarCollapsed ? " isCollapsed" : ""}`}
        >
          <div className="merchantSidebarTop">
            <span className="merchantSidebarBrand">
              <span className="merchantSidebarMark" aria-hidden="true" />
              <span className="merchantSidebarLabel">
                {t("pagesText.merchantSidebar.workspace")}
              </span>
            </span>
            <button
              type="button"
              className="merchantSidebarToggle"
              onClick={() => setSidebarCollapsed((value) => !value)}
              aria-label={
                sidebarCollapsed
                  ? t("pagesText.merchantSidebar.expandNavigation")
                  : t("pagesText.merchantSidebar.collapseNavigation")
              }
              aria-expanded={!sidebarCollapsed}
              aria-controls="customer-workspace-navigation"
              title={
                sidebarCollapsed
                  ? t("pagesText.merchantSidebar.expandNavigation")
                  : t("pagesText.merchantSidebar.collapseNavigation")
              }
            >
              {sidebarCollapsed ? (
                <MenuOutlinedIcon aria-hidden="true" />
              ) : (
                <MenuOpenOutlinedIcon aria-hidden="true" />
              )}
            </button>
          </div>
          <nav
            id="customer-workspace-navigation"
            className="merchantSidebarNav"
            aria-label={t("pagesText.merchantSidebar.workspace")}
          >
            {visibleSections.map(({ path, icon: Icon, label }) => (
              <NavLink
                key={path}
                to={`${basePath}/${path}`}
                className="merchantSidebarLink"
                end
                aria-label={t(label)}
                title={sidebarCollapsed ? t(label) : undefined}
              >
                <Icon aria-hidden="true" />
                <span>{t(label)}</span>
              </NavLink>
            ))}
          </nav>
        </aside>
        <div className="customerWorkspaceContent">
          <Suspense fallback={<StoreSetupPanelFallback />}>
            <Outlet />
          </Suspense>
        </div>
      </div>
    </main>
  );
}
