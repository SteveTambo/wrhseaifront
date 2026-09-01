import { Children } from "react";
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
import AccountPayments from "./pages/AccountPayments/AccountPayments";
import Profile from "./pages/Profile/Profile";
import StoreSetupLayout from "./pages/StoreSetup/StoreSetupLayout";
import ProductsList from "./pages/StoreSetup/ProductsList";
import ProductForm from "./pages/StoreSetup/ProductForm";
import CategoriesManager from "./pages/StoreSetup/CategoriesManager";
import StoreProfileForm from "./pages/StoreSetup/StoreProfileForm";
import Terms from "./pages/Legal/Terms";
import Privacy from "./pages/Legal/Privacy";
import Eula from "./pages/Legal/Eula";
import ProtectedRoute from "./components/Auth/ProtectedRoute";

import "./app.scss";

const Layout = () => {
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
