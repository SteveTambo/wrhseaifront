// @ts-nocheck
// Warm merchant route chunks on intent (hover/focus/touch), not on startup.
// import() is module-cached by the browser, so the later React.lazy import is
// effectively free without making every merchant tool part of initial JS.
const merchantRoutes = {
  "/account/store/products": () => import("../pages/StoreSetup/ProductsList"),
  "/account/store/orders": () => import("../pages/StoreSetup/OrdersList"),
  "/account/store/tickets": () => import("../pages/StoreSetup/TicketsList"),
  "/account/store/categories": () =>
    import("../pages/StoreSetup/CategoriesManager"),
  "/account/store/profile": () =>
    import("../pages/StoreSetup/StoreProfileForm"),
  "/account/store/analytics": () => import("../pages/StoreSetup/Analytics"),
  "/account/store/messages": () => import("../pages/StoreSetup/Messages"),
  "/account/store/docs": () => import("../pages/StoreSetup/MerchantDocs"),
  "/account/profile?tab=team": () => import("../pages/Profile/Profile"),
};

const warmed = new Set();

export function prefetchRoute(path) {
  const loader = merchantRoutes[path];
  if (!loader || warmed.has(path)) return;
  warmed.add(path);
  loader().catch(() => warmed.delete(path));
}
