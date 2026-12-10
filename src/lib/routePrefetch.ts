type RouteLoader = () => Promise<unknown>;

// Warm route chunks on intent (hover/focus/touch), not on startup. import() is
// module-cached by the browser, so the later React.lazy import is effectively
// free without making every page part of the initial JavaScript.
const exactRoutes: Record<string, RouteLoader> = {
  "/account/store/products": () => import("../pages/StoreSetup/ProductsList"),
  "/account/store/orders": () => import("../pages/StoreSetup/OrdersList"),
  "/account/store/tickets": () => import("../pages/StoreSetup/TicketsList"),
  "/account/store/categories": () =>
    import("../pages/StoreSetup/CategoriesManager"),
  "/account/store/profile": () =>
    import("../pages/StoreSetup/StoreProfileForm"),
  "/account/store/agents": () =>
    import("../pages/Profile/MerchantAgentAccessTab"),
  "/account/store/analytics": () => import("../pages/StoreSetup/Analytics"),
  "/account/store/messages": () => import("../pages/StoreSetup/Messages"),
  "/account/store/docs": () => import("../pages/StoreSetup/MerchantDocs"),
  "/account/profile?tab=team": () => import("../pages/Profile/Profile"),
  "/account/payments": () => import("../pages/AccountPayments/AccountPayments"),
  "/account/profile": () => import("../pages/Profile/Profile"),
  "/account/settings": () => import("../pages/Profile/Profile"),
  "/account/customer": () =>
    import("../pages/CustomerWorkspace/CustomerWorkspace"),
  "/account/store": () =>
    Promise.all([
      import("../pages/StoreSetup/StoreSetupLayout"),
      import("../pages/StoreSetup/ProductsList"),
    ]),
  "/messages": () => import("../pages/StoreSetup/Messages"),
  "/login": () => import("../pages/Login/Login"),
  "/signup": () => import("../pages/Signup/Signup"),
  "/forgot-password": () => import("../pages/ForgotPassword/ForgotPassword"),
  "/reset-password": () => import("../pages/ResetPassword/ResetPassword"),
};

const warmed = new Set<RouteLoader>();

/** Same handler object per path so grids of Links do not get new props every render. */
const intentPrefetchByPath = new Map<
  string,
  {
    onMouseEnter: () => void;
    onFocus: () => void;
    onTouchStart: () => void;
  }
>();

const publicRoutes: Array<[RegExp, RouteLoader]> = [
  [/^\/$/, () => import("../pages/Home/Home")],
  [/^\/area\/[^/]+$/, () => import("../pages/Area/Area")],
  [/^\/store\/(?:private\/[^/]+|[^/]+)$/, () => import("../pages/Store/Store")],
  [/^\/product\/[^/]+$/, () => import("../pages/Product/Product")],
  [/^\/what-is-wrhse$/, () => import("../pages/WhatIsWrhse/WhatIsWrhse")],
  [/^\/what-is-ivana$/, () => import("../pages/WhatIsIvana/WhatIsIvana")],
  [
    /^\/agentic-ai-integration$/,
    () => import("../pages/WhatIsAgenticAi/WhatIsAgenticAi"),
  ],
  [/^\/status$/, () => import("../pages/Status/Status")],
  [/^\/contact$/, () => import("../pages/Contact/Contact")],
  [/^\/terms$/, () => import("../pages/Legal/Terms")],
  [/^\/privacy$/, () => import("../pages/Legal/Privacy")],
  [/^\/eula$/, () => import("../pages/Legal/Eula")],
];

export function prefetchRoute(path: string): void {
  const routePath = path.split(/[?#]/, 1)[0] || "/";
  const loader =
    exactRoutes[path] ??
    publicRoutes.find(([pattern]) => pattern.test(routePath))?.[1];
  if (!loader || warmed.has(loader)) return;
  warmed.add(loader);
  void loader().catch(() => warmed.delete(loader));
}

export function prefetchRouteOnIntent(path: string) {
  let handlers = intentPrefetchByPath.get(path);
  if (!handlers) {
    const prefetch = () => prefetchRoute(path);
    handlers = {
      onMouseEnter: prefetch,
      onFocus: prefetch,
      onTouchStart: prefetch,
    };
    intentPrefetchByPath.set(path, handlers);
  }
  return handlers;
}
