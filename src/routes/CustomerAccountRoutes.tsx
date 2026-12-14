import type { RouteObject } from "react-router-dom";
import { Navigate } from "react-router-dom";
import ProtectedRoute from "../components/Auth/ProtectedRoute";
import { lazyRoute } from "../lib/lazyRoute";

const Profile = lazyRoute(() => import("../pages/Profile/Profile"));
const AccountProfileRoute = lazyRoute(
  () => import("../pages/Profile/AccountProfileRoute"),
);
const CustomerWorkspace = lazyRoute(
  () => import("../pages/CustomerWorkspace/CustomerWorkspace"),
);
const CustomerAgentDocs = lazyRoute(
  () => import("../pages/CustomerWorkspace/CustomerAgentDocs"),
);
const CustomerAgentAccess = lazyRoute(
  () => import("../pages/CustomerWorkspace/CustomerAgentAccess"),
);
const CustomerWorkspaceOrders = lazyRoute(
  () => import("../pages/CustomerWorkspace/CustomerWorkspaceOrders"),
);
const CustomerWorkspaceTickets = lazyRoute(
  () => import("../pages/CustomerWorkspace/CustomerWorkspaceTickets"),
);
const CustomerWorkspaceWhatsNew = lazyRoute(
  () => import("../pages/CustomerWorkspace/CustomerWorkspaceWhatsNew"),
);
const Messages = lazyRoute(() => import("../pages/StoreSetup/Messages"));

const customerAccountRoutes: RouteObject[] = [
  {
    path: "/account/profile",
    element: (
      <ProtectedRoute>
        <AccountProfileRoute />
      </ProtectedRoute>
    ),
  },
  {
    path: "/account/settings",
    element: (
      <ProtectedRoute>
        <Profile />
      </ProtectedRoute>
    ),
  },
  {
    path: "/account/customer",
    element: (
      <ProtectedRoute>
        <CustomerWorkspace />
      </ProtectedRoute>
    ),
    children: [
      { index: true, element: <Navigate to="agents" replace /> },
      { path: "agents", element: <CustomerAgentAccess /> },
      { path: "messages", element: <Messages /> },
      { path: "docs", element: <CustomerAgentDocs /> },
      { path: "whats-new", element: <CustomerWorkspaceWhatsNew /> },
      { path: "orders", element: <CustomerWorkspaceOrders /> },
      { path: "tickets", element: <CustomerWorkspaceTickets /> },
    ],
  },
];

export default customerAccountRoutes;
