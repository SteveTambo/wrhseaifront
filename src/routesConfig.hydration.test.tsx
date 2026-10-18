import type { ComponentType } from "react";
import { act } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { hydrateRoot, type Root } from "react-dom/client";
// All router imports come from react-router-dom: react-router has separate
// CJS and ESM builds, and mixing the two splits the router context.
import {
  createMemoryRouter,
  createStaticHandler,
  createStaticRouter,
  RouterProvider,
  StaticRouterProvider,
} from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { Layout, ServerLayout } from "./routesConfig";

// Layout hydration must work without payment configuration, including in CI.
vi.mock("./config", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./config")>();
  return { ...actual, config: { ...actual.config, solanaRpc: "" } };
});

vi.mock("./components/Navbar/Navbar", () => ({
  default: () => <nav>Navigation</nav>,
}));
vi.mock("./components/Footer/Footer", () => ({
  default: () => <footer>Footer</footer>,
}));
vi.mock("./components/AssistantWidget/AssistantWidget", () => ({
  default: () => null,
}));
vi.mock("./components/Toast/Toast", () => ({ default: () => null }));

function page(LayoutComponent: ComponentType) {
  const router = createMemoryRouter([
    {
      path: "/",
      element: <LayoutComponent />,
      children: [{ index: true, element: <main>Storefront</main> }],
    },
  ]);
  return <RouterProvider router={router} />;
}

describe("storefront layout hydration", () => {
  it("hydrates server content without replacing the page or recovering from mismatches", async () => {
    const container = document.createElement("div");
    const handler = createStaticHandler([
      {
        path: "/",
        element: <ServerLayout />,
        children: [{ index: true, element: <main>Storefront</main> }],
      },
    ]);
    const context = await handler.query(new Request("http://localhost/"));
    if (context instanceof Response) {
      throw new Error("Expected the static handler to return a context.");
    }
    const router = createStaticRouter(handler.dataRoutes, context);
    container.innerHTML = renderToString(
      <StaticRouterProvider
        router={router}
        context={context}
        hydrate={false}
      />,
    );
    document.body.appendChild(container);
    const originalPage = container.querySelector("main");
    if (!originalPage) throw new Error("Expected the server page markup.");
    const onRecoverableError = vi.fn();
    let root: Root | undefined;
    try {
      await act(async () => {
        root = hydrateRoot(container, page(Layout), { onRecoverableError });
      });
      expect(onRecoverableError).not.toHaveBeenCalled();
      expect(container.querySelector("main")).toBe(originalPage);
      expect(originalPage.textContent).toBe("Storefront");
    } finally {
      await act(async () => root?.unmount());
      container.remove();
    }
  });
});
