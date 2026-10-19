import { useQuery } from "@tanstack/react-query";
import {
  Link,
  NavLink,
  Outlet,
  useOutletContext,
  useSearchParams,
  useLocation,
} from "react-router-dom";
import { Alert, Button, CircularProgress } from "@mui/material";
import { fetchTeamWorkspaces, type TeamWorkspace } from "../../api/accountApi";
import { fetchTicketByCode } from "../../api/storeTicketApi";
import { useAccountQueryKey } from "../../lib/accountQueryScope";
import { StoreSessionProvider } from "../StoreSetup/StoreSessionContext";
import "../StoreSetup/StoreSetup.scss";

export default function TeamWorkspaceLayout() {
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
    return <CircularProgress aria-label="Loading assigned stores" />;
  if (query.isError)
    return (
      <Alert severity="error">
        Could not load your assigned stores.{" "}
        <Button size="small" color="inherit" onClick={() => query.refetch()}>
          Retry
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
          <h1>Assigned work</h1>
          <p>
            No products have been assigned to you. Ask the store owner to add
            you to their team and share the products you will work with.
          </p>
          <Link to="/account/profile?tab=team">My Teams</Link>
        </div>
      </div>
    );
  const search = workspace
    ? `?store=${encodeURIComponent(workspace.tenantSlug)}`
    : "";
  return (
    <div className="storeSetup">
      <div className="storeSetupHeader">
        <h1>Assigned work</h1>
      </div>
      <label htmlFor="assignedStore">Store</label>{" "}
      <select
        id="assignedStore"
        value={workspace?.tenantSlug ?? ""}
        onChange={(event) => setParams({ store: event.target.value })}
      >
        {!workspace && <option value="">Choose an assigned store</option>}
        {workspaces.map((item) => (
          <option key={item.tenantSlug} value={item.tenantSlug}>
            {item.name}
            {item.isOwner ? " (your store)" : ""}
          </option>
        ))}
      </select>
      <nav aria-label="Assigned work" className="ticketFilters">
        <NavLink to={`/account/team${search}`} end>
          Products
        </NavLink>
        <NavLink to={`/account/team/tickets${search}`}>Tickets</NavLink>
        <NavLink to={`/account/team/orders${search}`}>Orders</NavLink>
        <Link to="/account/profile?tab=team">My Teams</Link>
      </nav>
      {workspace ? (
        <StoreSessionProvider
          value={{
            tenantSlug: workspace.tenantSlug,
            teamAccess: !workspace.isOwner,
          }}
        >
          <Outlet key={workspace.tenantSlug} context={{ workspace }} />
        </StoreSessionProvider>
      ) : (
        <Alert severity="warning">
          You no longer have access to the selected store. Choose another
          assigned store.
        </Alert>
      )}
    </div>
  );
}

export function AssignedProducts() {
  const { workspace } = useOutletContext<{ workspace: TeamWorkspace }>();
  return (
    <div className="storeSetupPanel">
      <h2>{workspace.name}</h2>
      {workspace.isOwner && (
        <p>
          <Link to="/account/store/products">Manage your store products</Link>
        </p>
      )}
      <p>Scan buyer tickets or collection codes for your assigned products.</p>
      <ul>
        {workspace.products.map((product) => (
          <li key={product.id}>
            {product.title || `Product ${product.id}`} ·{" "}
            {product.eventStage || product.admissionKind === "CINEMA"
              ? "Event tickets"
              : "Order collection"}
          </li>
        ))}
      </ul>
    </div>
  );
}
