import { Suspense } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import {
  Link,
  NavLink,
  Outlet,
  useOutletContext,
  useSearchParams,
  useLocation,
} from "react-router-dom";
import { Alert, Button } from "@mui/material";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import CheckroomOutlinedIcon from "@mui/icons-material/CheckroomOutlined";
import ConfirmationNumberOutlinedIcon from "@mui/icons-material/ConfirmationNumberOutlined";
import ShoppingBagOutlinedIcon from "@mui/icons-material/ShoppingBagOutlined";
import { fetchTeamWorkspaces, type TeamWorkspace } from "../../api/accountApi";
import { fetchTicketByCode } from "../../api/storeTicketApi";
import { useAccountQueryKey } from "../../lib/accountQueryScope";
import { StoreSessionProvider } from "../StoreSetup/StoreSessionContext";
import {
  StoreSetupPanelFallback,
  StoreSetupShellFallback,
} from "../StoreSetup/StoreSetupFallback";
import "../StoreSetup/StoreSetup.scss";
import "./TeamWorkspaceLayout.scss";

export default function TeamWorkspaceLayout() {
  const { t } = useTranslation();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const store = params.get("store");
  const code = params.get("code");
  const query = useQuery({
    queryKey: useAccountQueryKey(["team-workspaces"]),
    queryFn: ({ signal }) => fetchTeamWorkspaces({ signal }),
    retry: false,
  });
  const ticket = useQuery({
    queryKey: useAccountQueryKey(["team-ticket-context", code]),
    queryFn: () => fetchTicketByCode(code!),
    enabled: !store && Boolean(code) && location.pathname.endsWith("/tickets"),
    retry: false,
  });
  if (query.isPending || (ticket.isFetching && !store))
    return <StoreSetupShellFallback />;
  if (query.isError)
    return (
      <Alert severity="error">
        {t("profile.team.loadFailed")}{" "}
        <Button size="small" color="inherit" onClick={() => query.refetch()}>
          {t("profile.team.retry")}
        </Button>
      </Alert>
    );
  const workspaces = query.data;
  const suggested = ticket.data?.tenantSlug;
  const workspace =
    workspaces.find((item) => item.tenantSlug === (store || suggested)) ??
    (!store
      ? (workspaces.find((item) => item.isOwner) ?? workspaces[0])
      : undefined);
  if (!workspaces.length)
    return (
      <div className="authPage">
        <div className="authCard">
          <h1>{t("profile.team.assignedWork")}</h1>
          <p>{t("profile.team.noneAssigned")}</p>
          <Link to="/account/profile?tab=team">
            {t("profile.team.myTeams")}
          </Link>
        </div>
      </div>
    );
  const search = workspace
    ? `?store=${encodeURIComponent(workspace.tenantSlug)}`
    : "";
  return (
    <div className="storeSetup teamWorkspace">
      <div className="storeSetupHeader">
        <h1>{t("profile.team.assignedWork")}</h1>
      </div>
      <div className="teamWorkspaceStorePicker">
        <label htmlFor="assignedStore">{t("profile.team.store")}</label>
        <select
          id="assignedStore"
          value={workspace?.tenantSlug ?? ""}
          onChange={(event) => setParams({ store: event.target.value })}
        >
          {!workspace && (
            <option value="">{t("profile.team.chooseStore")}</option>
          )}
          {workspaces.map((item) => (
            <option key={item.tenantSlug} value={item.tenantSlug}>
              {item.name}
              {item.isOwner ? t("profile.team.yourStore") : ""}
            </option>
          ))}
        </select>
      </div>
      <nav
        aria-label={t("profile.team.assignedWork")}
        className="ticketFilters teamWorkspaceTabs"
      >
        <NavLink to={`/account/team${search}`} end>
          {t("profile.team.products")}
        </NavLink>
        <NavLink to={`/account/team/tickets${search}`}>
          {t("profile.team.tickets")}
        </NavLink>
        <NavLink to={`/account/team/orders${search}`}>
          {t("profile.team.orders")}
        </NavLink>
        {workspace && <TeamWorkspaceMyTeamsLink workspace={workspace} />}
      </nav>
      {workspace ? (
        <StoreSessionProvider
          value={{
            tenantSlug: workspace.tenantSlug,
            teamAccess: !workspace.isOwner,
            assignedWork: true,
          }}
        >
          <Suspense fallback={<StoreSetupPanelFallback />}>
            <Outlet key={workspace.tenantSlug} context={{ workspace }} />
          </Suspense>
        </StoreSessionProvider>
      ) : (
        <Alert severity="warning">{t("profile.team.accessLost")}</Alert>
      )}
    </div>
  );
}

export function AssignedProducts() {
  const { t } = useTranslation();
  const { workspace } = useOutletContext<{ workspace: TeamWorkspace }>();
  const storeQuery = `?store=${encodeURIComponent(workspace.tenantSlug)}`;
  return (
    <div className="storeSetupPanel teamAssignedProducts">
      <header className="teamAssignedHeader">
        <div>
          <h2>{workspace.name}</h2>
          <p>{t("profile.team.scanHint")}</p>
        </div>
        {workspace.isOwner && (
          <Link className="teamManageProducts" to="/account/store/products">
            {t("profile.team.manageProducts")}
          </Link>
        )}
      </header>
      <section
        className="teamAssignedSection"
        aria-labelledby="teamAssignedProductsHeading"
      >
        <div className="teamAssignedSectionHeading">
          <h3 id="teamAssignedProductsHeading">{t("profile.team.products")}</h3>
          <span>{workspace.products.length}</span>
        </div>
        {workspace.products.length > 0 ? (
          <ul className="teamAssignedList">
            {workspace.products.map((product) => {
              const isEvent =
                Boolean(product.eventStage) ||
                product.admissionKind === "CINEMA";
              const ProductIcon = isEvent
                ? ConfirmationNumberOutlinedIcon
                : product.admissionKind
                  ? ShoppingBagOutlinedIcon
                  : CheckroomOutlinedIcon;
              const actionLabel = isEvent
                ? t("profile.team.openTickets")
                : t("profile.team.collectOrders");
              const actionPath = isEvent ? "tickets" : "orders";
              return (
                <li className="teamAssignedProduct" key={product.id}>
                  <span className="teamAssignedProductIcon" aria-hidden="true">
                    <ProductIcon />
                  </span>
                  <span className="teamAssignedProductMeta">
                    <span className="teamAssignedProductName">
                      {product.title ||
                        t("profile.team.productFallback", { id: product.id })}
                    </span>
                    <span className="teamAssignedProductType">
                      {isEvent
                        ? t("profile.team.eventTickets")
                        : t("profile.team.orderCollection")}
                    </span>
                  </span>
                  <Link
                    className="teamAssignedProductAction"
                    to={`/account/team/${actionPath}${storeQuery}`}
                  >
                    {actionLabel}
                    <ArrowForwardIcon aria-hidden="true" />
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="teamAssignedEmpty">{t("profile.team.noneAssigned")}</p>
        )}
      </section>
    </div>
  );
}

export function TeamWorkspaceMyTeamsLink({
  workspace,
}: {
  workspace: TeamWorkspace;
}) {
  const { t } = useTranslation();
  const search = `?store=${encodeURIComponent(workspace.tenantSlug)}`;
  return (
    <NavLink
      to={`/account/team/members${search}`}
      className={({ isActive }) => (isActive ? "active" : "")}
    >
      {t("profile.team.myTeams")}
    </NavLink>
  );
}
