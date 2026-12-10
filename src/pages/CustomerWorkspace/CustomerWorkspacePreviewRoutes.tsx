import { Navigate, type RouteObject } from "react-router-dom";
import { lazyRoute } from "../../lib/lazyRoute";

const CustomerWorkspace = lazyRoute(() => import("./CustomerWorkspace"));
const CustomerWorkspacePreviewPanel = lazyRoute(
  () => import("./CustomerWorkspacePreviewPanel"),
);
const CustomerAgentDocs = lazyRoute(() => import("./CustomerAgentDocs"));

const customerWorkspacePreviewRoutes: RouteObject[] = [
  {
    path: "/customer-workspace-preview",
    element: <CustomerWorkspace previewMode />,
    children: [
      { index: true, element: <Navigate to="agents" replace /> },
      { path: "agents", element: <CustomerWorkspacePreviewPanel /> },
      {
        path: "messages",
        element: <CustomerWorkspacePreviewPanel section="messages" />,
      },
      { path: "docs", element: <CustomerAgentDocs /> },
    ],
  },
];

export default customerWorkspacePreviewRoutes;
