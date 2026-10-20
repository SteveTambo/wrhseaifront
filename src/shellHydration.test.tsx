import { lazy, type ReactNode } from "react";
import { act } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { hydrateRoot, type Root } from "react-dom/client";
import {
  createMemoryRouter,
  createStaticHandler,
  createStaticRouter,
  RouterProvider,
  StaticRouterProvider,
} from "react-router-dom";
import { Provider } from "react-redux";
import { CacheProvider } from "@emotion/react";
import { ThemeProvider } from "@mui/material/styles";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
  type MockInstance,
} from "vitest";
import { Layout, ServerLayout } from "./routesConfig";
import { createAppStore } from "./redux/store";
import { createEmotionCache } from "./lib/emotionCache";
import { muiTheme } from "./lib/muiTheme";
import { onRecoverableError as filterRecoverableError } from "./lib/hydrationErrors";

// The real Navbar, Footer, Toast, StoreMap and IdleMount, rendered by the
// server and then hydrated with state the server could not know (a saved cart
// and sign-in, as redux-persist restores them). Only network and wallet
// edges are replaced.
vi.mock("./config", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./config")>();
  return { ...actual, config: { ...actual.config, solanaRpc: "" } };
});
vi.mock("./api/marketplaceApi", () => ({
  fetchAreas: vi.fn().mockResolvedValue([]),
}));
vi.mock("./api/accountApi", () => ({
  fetchAccount: vi.fn().mockResolvedValue({ id: 1, username: "saved-user" }),
}));
vi.mock("./lib/detectCountry", () => ({
  detectCountry: vi.fn().mockResolvedValue("ug"),
}));
vi.mock("./hooks/useWalletConnection", () => ({
  default: () => ({
    walletAddress: null,
    usdcBalance: null,
    connectWallet: vi.fn(),
    disconnectWallet: vi.fn(),
  }),
}));
vi.mock("./walletProviders", () => ({ listWalletProviders: () => [] }));
vi.mock("./hooks/useBackButton", () => ({ default: () => {} }));
vi.mock("./components/Cart/Cart", () => ({ default: () => null }));
vi.mock("./components/AssistantWidget/AssistantWidget", () => ({
  default: () => null,
}));
vi.mock("./components/NewsletterDialog/NewsletterDialog", () => ({
  default: () => null,
}));

vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    disconnect() {}
  },
);

const savedCart = {
  products: [
    {
      id: 1,
      title: "Saved",
      price: 5,
      quantity: 1,
      isConsignment: false,
      supplierWallet: null,
      tenantSlug: null,
      areaIds: [],
    },
  ],
};

function providers(children: ReactNode, state?: object) {
  const store = createAppStore({ preloadedState: state });
  return (
    <CacheProvider value={createEmotionCache()}>
      <ThemeProvider theme={muiTheme}>
        <Provider store={store}>
          <QueryClientProvider client={new QueryClient()}>
            <div>{children}</div>
          </QueryClientProvider>
        </Provider>
      </ThemeProvider>
    </CacheProvider>
  );
}

async function serverHtml(child: ReactNode) {
  const handler = createStaticHandler([
    {
      path: "/",
      element: <ServerLayout />,
      children: [{ index: true, element: child }],
    },
  ]);
  const context = await handler.query(new Request("http://localhost/"));
  if (context instanceof Response) throw new Error("Expected a context.");
  const router = createStaticRouter(handler.dataRoutes, context);
  return renderToString(
    providers(
      <StaticRouterProvider
        router={router}
        context={context}
        hydrate={false}
      />,
    ),
  );
}

describe("shell hydration with the real Navbar, Footer, Toast and StoreMap", () => {
  let container: HTMLDivElement;
  let root: Root | undefined;
  let consoleError: MockInstance<typeof console.error>;

  beforeEach(() => {
    container = document.createElement("div");
    document.body.appendChild(container);
    consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(async () => {
    await act(async () => root?.unmount());
    container.remove();
    consoleError.mockRestore();
    window.history.pushState({}, "", "/");
  });

  const hydrate = async (
    html: string,
    child: ReactNode,
    state?: object,
    onRecoverableError = vi.fn(),
  ) => {
    // Dev-only server warnings (MUI Modal's useLayoutEffect) are not hydration
    // problems; only what the client logs counts.
    consoleError.mockClear();
    container.innerHTML = html;
    const router = createMemoryRouter([
      {
        path: "/",
        element: <Layout />,
        children: [{ index: true, element: child }],
      },
    ]);
    await act(async () => {
      root = hydrateRoot(
        container,
        providers(<RouterProvider router={router} />, state),
        { onRecoverableError },
      );
    });
    return onRecoverableError;
  };

  it("hydrates a signed-out server render, then reveals the saved cart and account without a mismatch", async () => {
    const page = <h1>Storefront</h1>;
    const html = await serverHtml(page);
    // Nothing the server could not know is in its markup.
    expect(html).toContain("<span>0</span>");
    expect(html).not.toContain("saved-user");

    const recoverable = await hydrate(html, page, {
      cart: savedCart,
      auth: { user: { id: 1, username: "saved-user", email: "a@b.c" } },
    });
    const navbar = container.querySelector(".navbar");
    expect(recoverable).not.toHaveBeenCalled();
    const warnings = consoleError.mock.calls.filter((call) =>
      /hydrat|did not match|Warning:/i.test(String(call[0])),
    );
    expect(warnings).toEqual([]);

    // After the first commit the persisted values appear, in the same nodes.
    expect(container.querySelector(".navbar")).toBe(navbar);
    expect(container.querySelector(".cartIcon span")?.textContent).toBe("1");
  });

  it("keeps the idle-mounted widgets out of both renders", async () => {
    const html = await serverHtml(<h1>Storefront</h1>);
    expect(html).not.toContain("assistantWidget");
    expect(html).toContain('class="toastStack"');
    expect(html).toContain("storeMapLauncher");
  });

  it("does not report the intentional client render of a lazy sign-in route", async () => {
    // The server cannot finish a lazy route's Suspense boundary, so it sends
    // the skeleton and the client renders the page itself.
    const make = () =>
      lazy(() => Promise.resolve({ default: () => <h1>Log in</h1> }));
    const Server = make();
    const Client = make();
    const html = await serverHtml(<Server />);
    expect(html).toContain("routeSkeleton");

    window.history.pushState({}, "", "/login");
    const reported = vi.fn();
    vi.stubGlobal("reportError", reported);
    try {
      const recoverable = vi.fn(filterRecoverableError);
      await hydrate(html, <Client />, undefined, recoverable);
      // React raised it, the filter dropped it.
      expect(recoverable).toHaveBeenCalled();
      expect(reported).not.toHaveBeenCalled();
      expect(container.querySelector("h1")?.textContent).toBe("Log in");
    } finally {
      vi.unstubAllGlobals();
      vi.stubGlobal(
        "ResizeObserver",
        class {
          observe() {}
          disconnect() {}
        },
      );
    }
  });
});
