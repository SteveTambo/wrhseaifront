// @ts-nocheck
import { Suspense, useEffect, useLayoutEffect, useRef } from "react";
import { Outlet, useLocation, useNavigationType } from "react-router-dom";
import Skeleton from "react-loading-skeleton";
import Footer from "./components/Footer/Footer";
import NewsletterDialog from "./components/NewsletterDialog/NewsletterDialog";
import Navbar from "./components/Navbar/Navbar";
import AssistantWidget from "./components/AssistantWidget/AssistantWidget";
import StoreMap from "./components/StoreMap/StoreMap";
import Toast from "./components/Toast/Toast";
import ServerWakingNotice from "./components/ServerWakingNotice/ServerWakingNotice";
import Home from "./pages/Home/Home";
import Area from "./pages/Area/Area";
import Store from "./pages/Store/Store";
import Product from "./pages/Product/Product";
import ProtectedRoute from "./components/Auth/ProtectedRoute";
import RouteError from "./components/RouteError/RouteError";
import { lazyRoute } from "./lib/lazyRoute";

const RouteSkeleton = () => (
  <div className="routeFallback routeSkeleton" role="status" aria-live="polite">
    <div className="routeSkeletonCard" aria-busy="true">
      <Skeleton width="180px" height={24} />
      <Skeleton width="220px" height={18} />
      <Skeleton height={50} />
      <Skeleton height={50} />
      <div className="routeSkeletonActions">
        <Skeleton width="128px" height={42} />
        <Skeleton width="176px" height={42} />
      </div>
    </div>
  </div>
);

import WhatIsWrhse from "./pages/WhatIsWrhse/WhatIsWrhse";
import WhatIsIvana from "./pages/WhatIsIvana/WhatIsIvana";
import WhatIsAgenticAi from "./pages/WhatIsAgenticAi/WhatIsAgenticAi";
import Contact from "./pages/Contact/Contact";
import Terms from "./pages/Legal/Terms";
import Privacy from "./pages/Legal/Privacy";
import Eula from "./pages/Legal/Eula";
// Keep public QR destinations eager so SSR emits their full page content.
import Verify from "./pages/Verify/Verify";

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
const Profile = lazyRoute(() => import("./pages/Profile/Profile"));
const TeamWorkspaceLayout = lazyRoute(
  () => import("./pages/Profile/TeamWorkspaceLayout"),
);
const AssignedProducts = lazyRoute(() =>
  import("./pages/Profile/TeamWorkspaceLayout").then((module) => ({
    default: module.AssignedProducts,
  })),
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

// Moves keyboard focus into the page without adding a history entry, which
// a plain #fragment link would.
const skipToContent = (event) => {
  const main = document.getElementById("main-content");
  if (!main) return;
  event.preventDefault();
  main.focus();
  main.scrollIntoView();
};

const LayoutShell = ({ routeViewRef }) => (
  <div className="app">
    <a className="skipLink" href="#main-content" onClick={skipToContent}>
      Skip to main content
    </a>
    <Navbar />
    <Suspense fallback={<RouteSkeleton />}>
      <main
        className="routeView"
        id="main-content"
        tabIndex={-1}
        ref={routeViewRef}
      >
        <Outlet />
      </main>
    </Suspense>
    <Footer />
    <NewsletterDialog />
    <AssistantWidget />
    <StoreMap />
    <Toast />
    <ServerWakingNotice />
  </div>
);

export const Layout = () => {
  const location = useLocation();
  const navigationType = useNavigationType();
  const routeViewRef = useRef(null);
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

    const animation = routeView.animate([{ opacity: 0.82 }, { opacity: 1 }], {
      duration: 240,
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

const sharedChildren = [
  { path: "/", element: <Home /> },
  { path: "/area/:slug", element: <Area /> },
  { path: "/store/private/:shareToken", element: <Store /> },
  { path: "/store/:tenantSlug", element: <Store /> },
  { path: "/product/:id", element: <Product /> },
  { path: "/what-is-wrhse", element: <WhatIsWrhse /> },
  { path: "/what-is-ivana", element: <WhatIsIvana /> },
  { path: "/agentic-ai-integration", element: <WhatIsAgenticAi /> },
  { path: "/contact", element: <Contact /> },
  { path: "/verify/:code", element: <Verify /> },
  { path: "/collect/:code", element: <Verify variant="order" /> },
  { path: "/login", element: <Login /> },
  { path: "/signup", element: <Signup /> },
  { path: "/forgot-password", element: <ForgotPassword /> },
  { path: "/reset-password", element: <ResetPassword /> },
  { path: "/terms", element: <Terms /> },
  { path: "/privacy", element: <Privacy /> },
  { path: "/eula", element: <Eula /> },
  {
    path: "/account/payments",
    element: (
      <ProtectedRoute>
        <AccountPayments />
      </ProtectedRoute>
    ),
  },
  {
    path: "/account/profile",
    element: (
      <ProtectedRoute>
        <Profile />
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
        <MerchantDocs />
      </ProtectedRoute>
    ),
  },
  {
    path: "/account/store",
    element: (
      <ProtectedRoute>
        <StoreSetupLayout />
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
        <TeamWorkspaceLayout />
      </ProtectedRoute>
    ),
    children: [
      { index: true, element: <AssignedProducts /> },
      { path: "tickets", element: <TicketsList /> },
      { path: "orders", element: <OrdersList /> },
    ],
  },
  { path: "*", element: <RouteError /> },
];

export const routes = [
  {
    path: "/",
    element: <Layout />,
    errorElement: <RouteError />,
    children: sharedChildren,
  },
];

export const serverRoutes = [
  {
    path: "/",
    element: <ServerLayout />,
    errorElement: <RouteError />,
    children: sharedChildren,
  },
];
