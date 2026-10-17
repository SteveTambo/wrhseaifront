type RouteLoader = () => Promise<unknown>;

// Warm merchant route chunks on intent (hover/focus/touch), not on startup.
// import() is module-cached by the browser, so the later React.lazy import is
// effectively free without making every merchant tool part of initial JS.
const merchantRoutes: Record<string, RouteLoader> = {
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
};

const warmed = new Set<string>();

export function prefetchRoute(path: string): void {
  const loader = merchantRoutes[path];
  if (!loader || warmed.has(path)) return;
  warmed.add(path);
  void loader().catch(() => warmed.delete(path));
}
