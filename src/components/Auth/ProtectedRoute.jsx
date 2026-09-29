// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import { Navigate, useLocation } from "react-router-dom";
import useHydratedAuth from "../../hooks/useHydratedAuth";

// Requires login. Sends visitors to /login and returns them afterwards.
const ProtectedRoute = ({ children }) => {
  const { hydrated, isAuthenticated } = useHydratedAuth();
  const location = useLocation();

  if (!hydrated) return null;

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return children;
};

export default ProtectedRoute;
