import { Children } from "react";
import { createBrowserRouter, RouterProvider, Outlet } from "react-router-dom";
import Footer from "./components/Footer/Footer";
import Navbar from "./components/Navbar/Navbar";
import Home from "./pages/Home/Home";
import Products from "./pages/Products/Products";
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
import ProtectedRoute from "./components/Auth/ProtectedRoute";

import "./app.scss";

const Layout = () => {
  return (
    <div className="app">
      <Navbar />
      <Outlet />
      <Footer />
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
        path: "/products/:id",
        element: <Products />,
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
