import { Suspense } from "react";
import { Outlet } from "react-router-dom";
import Skeleton from "react-loading-skeleton";
import Footer from "./components/Footer/Footer";
import Navbar from "./components/Navbar/Navbar";
import AssistantWidget from "./components/AssistantWidget/AssistantWidget";
import Toast from "./components/Toast/Toast";
import Home from "./pages/Home/Home";
import Area from "./pages/Area/Area";
import Store from "./pages/Store/Store";
import Product from "./pages/Product/Product";
import Login from "./pages/Login/Login";
import Signup from "./pages/Signup/Signup";
import ForgotPassword from "./pages/ForgotPassword/ForgotPassword";
import ResetPassword from "./pages/ResetPassword/ResetPassword";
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
import Contact from "./pages/Contact/Contact";
import Terms from "./pages/Legal/Terms";
import Privacy from "./pages/Legal/Privacy";
import Eula from "./pages/Legal/Eula";
// Not lazy: ServerLayout renders with no <Suspense> boundary (so SSR emits
// full content instead of a fallback), and this is a public, unauthenticated
// route reached directly from ticket/receipt QR codes — exactly the case
// SSR exists for. A lazy() component suspending with nothing to catch it
// throws "component suspended while responding to synchronous input" out of
// renderToString, which server.js turns into a raw 500. It's small enough
// that inlining it costs nothing.
import Verify from "./pages/Verify/Verify";

const AccountPayments = lazyRoute(
  () => import("./pages/AccountPayments/AccountPayments"),
);
const Profile = lazyRoute(() => import("./pages/Profile/Profile"));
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

export const Layout = () => {
  return (
    <div className="app">
      <Navbar />
      <Suspense
        fallback={<RouteSkeleton />}
      >
        <Outlet />
      </Suspense>
      <Footer />
      <AssistantWidget />
      <Toast />
    </div>
  );
};

// SSR layout — no Suspense so renderToString emits full page content
export const ServerLayout = () => {
  return (
    <div className="app">
      <Navbar />
      <Outlet />
      <Footer />
      <AssistantWidget />
      <Toast />
    </div>
  );
};

const sharedChildren = [
  { path: "/", element: <Home /> },
  { path: "/area/:slug", element: <Area /> },
  { path: "/store/private/:shareToken", element: <Store /> },
  { path: "/store/:tenantSlug", element: <Store /> },
  { path: "/product/:id", element: <Product /> },
  { path: "/what-is-wrhse", element: <WhatIsWrhse /> },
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
      { path: "analytics", element: <Analytics /> },
      { path: "messages", element: <Messages /> },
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
