import { useEffect, useLayoutEffect, useRef, type ComponentType } from "react";
import {
  Navigate,
  useLocation,
  useNavigationType,
  type RouteObject,
} from "react-router-dom";
import LayoutShell from "./components/LayoutShell/LayoutShell";
import ProtectedRoute from "./components/Auth/ProtectedRoute";
import BusinessAccountRoute from "./components/Auth/BusinessAccountRoute";
import RouteError from "./components/RouteError/RouteError";
import { lazyRoute } from "./lib/lazyRoute";
import customerAccountRoutes from "./routes/CustomerAccountRoutes";

const ClientHome = lazyRoute(() => import("./pages/Home/Home"));
const ClientArea = lazyRoute(() => import("./pages/Area/Area"));
const ClientStore = lazyRoute(() => import("./pages/Store/Store"));
const ClientProduct = lazyRoute(() => import("./pages/Product/Product"));
const ClientWhatIsWrhse = lazyRoute(
  () => import("./pages/WhatIsWrhse/WhatIsWrhse"),
);
const ClientWhatIsIvana = lazyRoute(
  () => import("./pages/WhatIsIvana/WhatIsIvana"),
);
const ClientStatus = lazyRoute(() => import("./pages/Status/Status"));
const ClientWhatIsAgenticAi = lazyRoute(
  () => import("./pages/WhatIsAgenticAi/WhatIsAgenticAi"),
);
const ClientContact = lazyRoute(() => import("./pages/Contact/Contact"));
const ClientTerms = lazyRoute(() => import("./pages/Legal/Terms"));
const ClientPrivacy = lazyRoute(() => import("./pages/Legal/Privacy"));
const ClientEula = lazyRoute(() => import("./pages/Legal/Eula"));
const ClientVerify = lazyRoute(() => import("./pages/Verify/Verify"));
const ClientArcPay = lazyRoute(() => import("./pages/ArcPay/ArcPayPage"));

// Sign-in pages are noindex and never prerendered, so they don't need to be
// in the bundle every visitor downloads.
const Login = lazyRoute(() => import("./pages/Login/Login"));
const Signup = lazyRoute(() => import("./pages/Signup/Signup"));
const ForgotPassword = lazyRoute(
  () => import("./pages/ForgotPassword/ForgotPassword"),
);
const ResetPassword = lazyRoute(
  () => import("./pages/ResetPassword/ResetPassword"),
);
const AccountPayments = lazyRoute(
  () => import("./pages/AccountPayments/AccountPayments"),
);
const AccountModeOnboarding = lazyRoute(
  () => import("./pages/AccountModeOnboarding/AccountModeOnboarding"),
);
const Wishlist = lazyRoute(() => import("./pages/Wishlist/Wishlist"));
const CustomerWorkspace = lazyRoute(
  () => import("./pages/CustomerWorkspace/CustomerWorkspace"),
);
const CustomerWorkspacePreviewPanel = lazyRoute(
  () => import("./pages/CustomerWorkspace/CustomerWorkspacePreviewPanel"),
);
const CustomerAgentDocs = lazyRoute(
  () => import("./pages/CustomerWorkspace/CustomerAgentDocs"),
);
const TeamWorkspaceLayout = lazyRoute(
  () => import("./pages/Profile/TeamWorkspaceLayout"),
);
const TeamProducts = lazyRoute(() => import("./pages/Profile/TeamProducts"));
const TeamWorkspaceMyTeams = lazyRoute(
  () => import("./pages/Profile/TeamWorkspaceMyTeams"),
);
const StoreSetupLayout = lazyRoute(
  () => import("./pages/StoreSetup/StoreSetupLayout"),
);
const ProductsList = lazyRoute(() => import("./pages/StoreSetup/ProductsList"));
const OrdersList = lazyRoute(() => import("./pages/StoreSetup/OrdersList"));
const TicketsList = lazyRoute(() => import("./pages/StoreSetup/TicketsList"));
const ProductForm = lazyRoute(() => import("./pages/StoreSetup/ProductForm"));
const CategoriesManager = lazyRoute(
  () => import("./pages/StoreSetup/CategoriesManager"),
);
const StoreProfileForm = lazyRoute(
  () => import("./pages/StoreSetup/StoreProfileForm"),
);
const Analytics = lazyRoute(() => import("./pages/StoreSetup/Analytics"));
const Messages = lazyRoute(() => import("./pages/StoreSetup/Messages"));
const MerchantDocs = lazyRoute(() => import("./pages/StoreSetup/MerchantDocs"));
const MerchantAgentAccessTab = lazyRoute(
  () => import("./pages/Profile/MerchantAgentAccessTab"),
);
const EmbedStorePage = lazyRoute(() => import("./pages/Embed/EmbedStorePage"));
const EmbedProductPage = lazyRoute(
  () => import("./pages/Embed/EmbedProductPage"),
);
const EmbedDemoPage = lazyRoute(() => import("./pages/Embed/EmbedDemoPage"));
const StoreProfileEmbedDemoPage = lazyRoute(
  () => import("./pages/StoreSetup/StoreProfileEmbedDemoPage"),
);
const ProductEmbedDemoPage = lazyRoute(
  () => import("./pages/StoreSetup/ProductEmbedDemoPage"),
);
const DiscountPreview = lazyRoute(
  () => import("./pages/DiscountPreview/DiscountPreview"),
);
const StorefrontPreview = lazyRoute(
  () => import("./pages/StorefrontPreview/StorefrontPreview"),
);

export const Layout = () => {
  const location = useLocation();
  const navigationType = useNavigationType();
  const routeViewRef = useRef<HTMLElement>(null);
  const previousPathnameRef = useRef(location.pathname);
  const previousAnimatedPathnameRef = useRef(location.pathname);

  // A new page starts at the top. Back and forward keep the browser's own
  // restoration, a #fragment keeps its anchor, and a change to only the
  // query string (a filter or tab) stays where the shopper is.
  useLayoutEffect(() => {
    const changedPage = previousPathnameRef.current !== location.pathname;
    previousPathnameRef.current = location.pathname;
    if (!changedPage || navigationType === "POP" || location.hash) return;
    window.scrollTo(0, 0);
  }, [location.pathname, location.hash, navigationType]);

  // Hide the floating discovery controls while the shopper scrolls down,
  // and bring them back as soon as they scroll up. This keeps the viewport
  // clear while browsing without making either control hard to find again.
  useEffect(() => {
    const body = document.body;
    const hiddenClass = "hideFloatingControlsOnScroll";
    let previousY = window.scrollY;
    let accumulatedDelta = 0;
    let frame = 0;

    body.classList.remove(hiddenClass);

    const updateScrollDirection = () => {
      frame = 0;
      const currentY = Math.max(0, window.scrollY);
      const delta = currentY - previousY;
      previousY = currentY;

      if (currentY <= 24) {
        accumulatedDelta = 0;
        body.classList.remove(hiddenClass);
        return;
      }

      accumulatedDelta =
        delta > 0
          ? Math.max(0, accumulatedDelta) + delta
          : Math.min(0, accumulatedDelta) + delta;

      if (accumulatedDelta >= 12) {
        body.classList.add(hiddenClass);
        accumulatedDelta = 0;
      } else if (accumulatedDelta <= -12) {
        body.classList.remove(hiddenClass);
        accumulatedDelta = 0;
      }
    };

    const onScroll = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(updateScrollDirection);
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame) window.cancelAnimationFrame(frame);
      body.classList.remove(hiddenClass);
    };
  }, [location.key]);

  // Animate only when the page changes, rather than on query-only navigation
  // such as filters and tabs. Animate the outlet instead of keying it by
  // location, which would remount layouts and lose form state. Browser only;
  // SSR uses LayoutShell.
  useLayoutEffect(() => {
    const changedPage =
      previousAnimatedPathnameRef.current !== location.pathname;
    previousAnimatedPathnameRef.current = location.pathname;
    if (!changedPage) return undefined;

    const routeView = routeViewRef.current;
    if (
      !routeView ||
      typeof routeView.animate !== "function" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return undefined;

    const animation = routeView.animate([{ opacity: 0.96 }, { opacity: 1 }], {
      duration: 140,
      easing: "cubic-bezier(0.22, 1, 0.36, 1)",
      fill: "both",
    });

    return () => animation.cancel();
  }, [location.pathname]);

  return <LayoutShell routeViewRef={routeViewRef} />;
};

// Keep the server's Suspense markers identical to the browser's first render
// without running browser-only motion effects during SSR.
export const ServerLayout = () => {
  return <LayoutShell />;
};

interface SharedPageComponents {
  HomePage: ComponentType;
  AreaPage: ComponentType;
  StorePage: ComponentType;
  ProductPage: ComponentType;
  WhatIsWrhsePage: ComponentType;
  WhatIsIvanaPage: ComponentType;
  WhatIsAgenticAiPage: ComponentType;
  StatusPage: ComponentType;
  ContactPage: ComponentType;
  TermsPage: ComponentType;
  PrivacyPage: ComponentType;
  EulaPage: ComponentType;
  VerifyPage: ComponentType<{ variant?: "ticket" | "order" }>;
  ArcPayPage: ComponentType;
  EmbedStorePage: ComponentType;
  EmbedProductPage: ComponentType;
}

export const createSharedChildren = ({
  HomePage,
  AreaPage,
  StorePage,
  ProductPage,
  WhatIsWrhsePage,
  WhatIsIvanaPage,
  WhatIsAgenticAiPage,
  StatusPage,
  ContactPage,
  TermsPage,
  PrivacyPage,
  EulaPage,
  VerifyPage,
  ArcPayPage,
  EmbedStorePage,
  EmbedProductPage,
}: SharedPageComponents): RouteObject[] => [
  { path: "/", element: <HomePage /> },
  { path: "/embed/store/:tenantSlug", element: <EmbedStorePage /> },
  { path: "/embed/product/:id", element: <EmbedProductPage /> },
  { path: "/area/:slug", element: <AreaPage /> },
  { path: "/store/private/:shareToken", element: <StorePage /> },
  { path: "/store/:tenantSlug", element: <StorePage /> },
  { path: "/product/:id", element: <ProductPage /> },
  { path: "/what-is-wrhse", element: <WhatIsWrhsePage /> },
  { path: "/what-is-ivana", element: <WhatIsIvanaPage /> },
  { path: "/agentic-ai-integration", element: <WhatIsAgenticAiPage /> },
  { path: "/status", element: <StatusPage /> },
  { path: "/contact", element: <ContactPage /> },
  { path: "/verify/:code", element: <VerifyPage /> },
  { path: "/pay/arc/:token", element: <ArcPayPage /> },
  { path: "/collect/:code", element: <VerifyPage variant="order" /> },
  { path: "/login", element: <Login /> },
  { path: "/signup", element: <Signup /> },
  { path: "/forgot-password", element: <ForgotPassword /> },
  { path: "/reset-password", element: <ResetPassword /> },
  { path: "/terms", element: <TermsPage /> },
  { path: "/privacy", element: <PrivacyPage /> },
  { path: "/eula", element: <EulaPage /> },
  {
    path: "/account/payments",
    element: (
      <ProtectedRoute>
        <BusinessAccountRoute>
          <AccountPayments />
        </BusinessAccountRoute>
      </ProtectedRoute>
    ),
  },
  {
    path: "/account/onboarding",
    element: (
      <ProtectedRoute allowAccountModeSelection>
        <AccountModeOnboarding />
      </ProtectedRoute>
    ),
  },
  ...customerAccountRoutes,
  {
    path: "/account/wishlist",
    element: (
      <ProtectedRoute>
        <Wishlist />
      </ProtectedRoute>
    ),
  },
  {
    path: "/messages",
    element: (
      <ProtectedRoute>
        <Messages />
      </ProtectedRoute>
    ),
  },
  {
    path: "/account/store/docs",
    element: (
      <ProtectedRoute>
        <BusinessAccountRoute>
          <MerchantDocs />
        </BusinessAccountRoute>
      </ProtectedRoute>
    ),
  },
  {
    path: "/account/store",
    element: (
      <ProtectedRoute>
        <BusinessAccountRoute>
          <StoreSetupLayout />
        </BusinessAccountRoute>
      </ProtectedRoute>
    ),
    children: [
      { index: true, element: <ProductsList /> },
      { path: "products", element: <ProductsList /> },
      { path: "products/new", element: <ProductForm /> },
      { path: "products/:id/edit", element: <ProductForm /> },
      { path: "orders", element: <OrdersList /> },
      { path: "tickets", element: <TicketsList /> },
      { path: "categories", element: <CategoriesManager /> },
      { path: "profile", element: <StoreProfileForm /> },
      { path: "agents", element: <MerchantAgentAccessTab /> },
      { path: "analytics", element: <Analytics /> },
      { path: "messages", element: <Messages /> },
    ],
  },
  {
    path: "/account/team",
    element: (
      <ProtectedRoute>
        <BusinessAccountRoute>
          <TeamWorkspaceLayout />
        </BusinessAccountRoute>
      </ProtectedRoute>
    ),
    children: [
      { index: true, element: <TeamProducts /> },
      { path: "tickets", element: <TicketsList /> },
      { path: "orders", element: <OrdersList /> },
      { path: "members", element: <TeamWorkspaceMyTeams /> },
    ],
  },
  { path: "*", element: <RouteError /> },
];

const clientChildren = createSharedChildren({
  HomePage: ClientHome,
  AreaPage: ClientArea,
  StorePage: ClientStore,
  ProductPage: ClientProduct,
  WhatIsWrhsePage: ClientWhatIsWrhse,
  WhatIsIvanaPage: ClientWhatIsIvana,
  WhatIsAgenticAiPage: ClientWhatIsAgenticAi,
  StatusPage: ClientStatus,
  ContactPage: ClientContact,
  TermsPage: ClientTerms,
  PrivacyPage: ClientPrivacy,
  EulaPage: ClientEula,
  VerifyPage: ClientVerify,
  ArcPayPage: ClientArcPay,
  EmbedStorePage,
  EmbedProductPage,
});
if (import.meta.env.DEV) {
  clientChildren.push({ path: "/wishlist-preview", element: <Wishlist /> });
  clientChildren.push({
    path: "/customer-workspace-preview",
    element: <CustomerWorkspace previewMode />,
    children: [
      { index: true, element: <Navigate to="agents" replace /> },
      {
        path: "agents",
        element: <CustomerWorkspacePreviewPanel />,
      },
      {
        path: "messages",
        element: <CustomerWorkspacePreviewPanel section="messages" />,
      },
      { path: "docs", element: <CustomerAgentDocs /> },
    ],
  });
  clientChildren.push({
    path: "/discount-preview",
    element: <DiscountPreview />,
  });
  clientChildren.push({
    path: "/storefront-preview",
    element: <StorefrontPreview />,
  });
  clientChildren.push({ path: "/embed-demo", element: <EmbedDemoPage /> });
  clientChildren.push({
    path: "/store-profile-embed-demo",
    element: <StoreProfileEmbedDemoPage />,
  });
  clientChildren.push({
    path: "/product-embed-demo",
    element: <ProductEmbedDemoPage />,
  });
}

export const routes: RouteObject[] = [
  {
    path: "/",
    element: <Layout />,
    errorElement: <RouteError />,
    children: clientChildren,
  },
];
