import { Suspense } from "react";
import { createBrowserRouter, RouterProvider, Outlet } from "react-router-dom";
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

import "./app.scss";

// Split out of the entry chunk. None of these is ever the first screen a
// shopper sees: the seller-facing store setup pages are behind auth, and
// the legal pages are reached from the footer. On a cold app start that's
// the difference between parsing them and not -- and the store-setup
// bundle in particular pulls in the whole product form and its uploader.
const AccountPayments = lazyRoute(() => import("./pages/AccountPayments/AccountPayments"));
const Profile = lazyRoute(() => import("./pages/Profile/Profile"));
const StoreSetupLayout = lazyRoute(() => import("./pages/StoreSetup/StoreSetupLayout"));
const ProductsList = lazyRoute(() => import("./pages/StoreSetup/ProductsList"));
const OrdersList = lazyRoute(() => import("./pages/StoreSetup/OrdersList"));
const TicketsList = lazyRoute(() => import("./pages/StoreSetup/TicketsList"));
const AdminStores = lazyRoute(() => import("./pages/Admin/AdminStores"));
const AdminReports = lazyRoute(() => import("./pages/Admin/AdminReports"));
const ProductForm = lazyRoute(() => import("./pages/StoreSetup/ProductForm"));
const CategoriesManager = lazyRoute(() => import("./pages/StoreSetup/CategoriesManager"));
const StoreProfileForm = lazyRoute(() => import("./pages/StoreSetup/StoreProfileForm"));
// Lazy for the same reason as the rest: it's a page you navigate to, not
// the first screen, and it carries its own sizeable stylesheet.
const WhatIsWrhse = lazyRoute(() => import("./pages/WhatIsWrhse/WhatIsWrhse"));
const Contact = lazyRoute(() => import("./pages/Contact/Contact"));
const Terms = lazyRoute(() => import("./pages/Legal/Terms"));
const Privacy = lazyRoute(() => import("./pages/Legal/Privacy"));
const Eula = lazyRoute(() => import("./pages/Legal/Eula"));
// Where a ticket QR lands. Public and lazy: it is reached by scanning a
// printed ticket, not by navigating the app, so it should cost nothing to
// everyone who never opens it.
const Verify = lazyRoute(() => import("./pages/Verify/Verify"));

const Layout = () => {
  return (
    <div className="app">
      <Navbar />
      {/* Covers every lazily-loaded route below. The chunks are on local
          disk in the APK, so this fallback is typically a single frame --
          it exists so a slow first read can't throw instead of waiting. */}
      <Suspense fallback={<div className="routeFallback" />}>
        <Outlet />
      </Suspense>
      <Footer />
      <AssistantWidget />
      <Toast />
    </div>
  );
};

const router = createBrowserRouter([
  {
    path: "/",
    element: <Layout />,
    // Catches everything nested below, including an unmatched path. The
    // router previously had none, so every error rendered React Router's
    // built-in developer screen to whoever hit it.
    errorElement: <RouteError />,
    children: [
      {
        path: "/",
        element: <Home />,
      },
      {
        path: "/area/:slug",
        element: <Area />,
      },
      {
        path: "/store/private/:shareToken",
        element: <Store />,
      },
      {
        path: "/store/:tenantSlug",
        element: <Store />,
      },
      {
        path: "/product/:id",
        element: <Product />,
      },
      {
        path: "/what-is-wrhse",
        element: <WhatIsWrhse />,
      },
      {
        path: "/contact",
        element: <Contact />,
      },
      {
        // The URL encoded in every ticket QR. Public by necessity — the
        // person scanning at the door may not be signed in on that device,
        // and the buyer scanning their own ticket never is. It shows the
        // code and nothing else; admitting happens behind the login, on
        // /account/store/tickets.
        path: "/verify/:code",
        element: <Verify />,
      },
      {
        // The URL encoded in every receipt's collection QR. Public for the
        // same reason /verify is — the person scanning at the stall may
        // not be signed in on that device, and it changes nothing on its
        // own. Collecting happens behind the login, on
        // /account/store/orders.
        path: "/collect/:code",
        element: <Verify variant="order" />,
      },
      {
        // Behind ProtectedRoute only for the login requirement — the
        // admin check itself is server-side on every request, so a
        // non-admin who reaches this page just gets 404s from the API.
        path: "/admin/stores",
        element: (
          <ProtectedRoute>
            <AdminStores />
          </ProtectedRoute>
        ),
      },
      {
        path: "/admin/reports",
        element: (
          <ProtectedRoute>
            <AdminReports />
          </ProtectedRoute>
        ),
      },
      {
        path: "/login",
        element: <Login />,
      },
      {
        path: "/signup",
        element: <Signup />,
      },
      {
        path: "/forgot-password",
        element: <ForgotPassword />,
      },
      {
        path: "/reset-password",
        element: <ResetPassword />,
      },
      {
        path: "/terms",
        element: <Terms />,
      },
      {
        path: "/privacy",
        element: <Privacy />,
      },
      {
        path: "/eula",
        element: <Eula />,
      },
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
        ],
      },
      {
        path: "*",
        element: <RouteError />,
      },
    ],
  },
]);

function App() {
  return (
    <div>
      <RouterProvider router={router} />
    </div>
  );
}

export default App;
