import { Navigate, useLocation } from "react-router-dom";
import { useSelector } from "react-redux";
import Skeleton from "react-loading-skeleton";
import { selectIsAuthenticated } from "../../redux/authSlice";
import useAuthReady from "./useAuthReady";

// Same frame as the app's route fallback, so the wait for the persisted
// session doesn't show an empty page that then jumps.
const AuthPending = () => (
  <div className="routeFallback routeSkeleton" role="status" aria-busy="true">
    <div className="routeSkeletonCard">
      <Skeleton width="180px" height={24} />
      <Skeleton height={50} />
      <Skeleton height={50} />
    </div>
  </div>
);

// Requires login. Sends visitors to /login and returns them afterwards.
/** @param {{children: import("react").ReactNode}} props */
const ProtectedRoute = ({ children }) => {
  const ready = useAuthReady();
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const location = useLocation();

  if (!ready) return <AuthPending />;

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return children;
};

export default ProtectedRoute;
