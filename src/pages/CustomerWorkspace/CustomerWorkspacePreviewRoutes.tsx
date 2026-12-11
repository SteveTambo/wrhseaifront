import { Navigate, type RouteObject } from "react-router-dom";
import { lazyRoute } from "../../lib/lazyRoute";

export function createCustomerWorkspacePreviewRoutes(): RouteObject[] {
  const CustomerWorkspace = lazyRoute(() => import("./CustomerWorkspace"));
  const CustomerAgentAccess = lazyRoute(() => import("./CustomerAgentAccess"));
  const CustomerWorkspacePreviewPanel = lazyRoute(
    () => import("./CustomerWorkspacePreviewPanel"),
  );
  const CustomerAgentDocs = lazyRoute(() => import("./CustomerAgentDocs"));

  return [
    {
      path: "/customer-workspace-preview",
      element: <CustomerWorkspace previewMode />,
      children: [
        { index: true, element: <Navigate to="agents" replace /> },
        { path: "agents", element: <CustomerAgentAccess /> },
        {
          path: "messages",
          element: <CustomerWorkspacePreviewPanel section="messages" />,
        },
        { path: "docs", element: <CustomerAgentDocs /> },
      ],
    },
  ];
}
