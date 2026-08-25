import React from "react";
import { useSelector } from "react-redux";
import { Navigate, useLocation } from "react-router-dom";
import { selectIsAuthenticated } from "../../redux/authSlice";

// Wrap any route element that should only render for a signed-up,
// logged-in account — e.g. the tenant payment key setup screen. Bounces
// anonymous visitors to /login and remembers where they were headed so
// Login can send them back after a successful sign-in.
const ProtectedRoute = ({ children }) => {
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const location = useLocation();

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return children;
};

export default ProtectedRoute;
