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
        className="ticketFilters"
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
        <Link to="/account/profile?tab=team">{t("profile.team.myTeams")}</Link>
      </nav>
      {workspace ? (
        <StoreSessionProvider
          value={{
            tenantSlug: workspace.tenantSlug,
            teamAccess: !workspace.isOwner,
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
  return (
    <div className="storeSetupPanel">
      <h2>{workspace.name}</h2>
      {workspace.isOwner && (
        <p>
          <Link to="/account/store/products">
            {t("profile.team.manageProducts")}
          </Link>
        </p>
      )}
      <p>{t("profile.team.scanHint")}</p>
      <ul>
        {workspace.products.map((product) => (
          <li key={product.id}>
            {product.title ||
              t("profile.team.productFallback", { id: product.id })}{" "}
            ·{" "}
            {product.eventStage || product.admissionKind === "CINEMA"
              ? t("profile.team.eventTickets")
              : t("profile.team.orderCollection")}
          </li>
        ))}
      </ul>
    </div>
  );
}
