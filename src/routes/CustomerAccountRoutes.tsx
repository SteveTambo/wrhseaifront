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
const Messages = lazyRoute(() => import("../pages/StoreSetup/Messages"));
const MerchantAgentAccessTab = lazyRoute(
  () => import("../pages/Profile/MerchantAgentAccessTab"),
);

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
      { path: "agents", element: <MerchantAgentAccessTab buyerMode /> },
      { path: "messages", element: <Messages /> },
      { path: "docs", element: <CustomerAgentDocs /> },
    ],
  },
];

export default customerAccountRoutes;
