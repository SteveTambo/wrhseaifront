import { lazy, Suspense } from "react";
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

import "./app.scss";

// Split out of the entry chunk. None of these is ever the first screen a
// shopper sees: the seller-facing store setup pages are behind auth, and
// the legal pages are reached from the footer. On a cold app start that's
// the difference between parsing them and not -- and the store-setup
// bundle in particular pulls in the whole product form and its uploader.
const AccountPayments = lazy(() => import("./pages/AccountPayments/AccountPayments"));
const Profile = lazy(() => import("./pages/Profile/Profile"));
const StoreSetupLayout = lazy(() => import("./pages/StoreSetup/StoreSetupLayout"));
const ProductsList = lazy(() => import("./pages/StoreSetup/ProductsList"));
const OrdersList = lazy(() => import("./pages/StoreSetup/OrdersList"));
const TicketsList = lazy(() => import("./pages/StoreSetup/TicketsList"));
const AdminStores = lazy(() => import("./pages/Admin/AdminStores"));
const AdminReports = lazy(() => import("./pages/Admin/AdminReports"));
const ProductForm = lazy(() => import("./pages/StoreSetup/ProductForm"));
const CategoriesManager = lazy(() => import("./pages/StoreSetup/CategoriesManager"));
const StoreProfileForm = lazy(() => import("./pages/StoreSetup/StoreProfileForm"));
// Lazy for the same reason as the rest: it's a page you navigate to, not
// the first screen, and it carries its own sizeable stylesheet.
const WhatIsWrhse = lazy(() => import("./pages/WhatIsWrhse/WhatIsWrhse"));
const Contact = lazy(() => import("./pages/Contact/Contact"));
const Terms = lazy(() => import("./pages/Legal/Terms"));
const Privacy = lazy(() => import("./pages/Legal/Privacy"));
const Eula = lazy(() => import("./pages/Legal/Eula"));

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
