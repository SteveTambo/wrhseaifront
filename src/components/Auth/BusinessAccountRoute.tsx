import { Navigate, useLocation } from "react-router-dom";
import { useSelector } from "react-redux";
import { selectCurrentUser } from "../../redux/authSlice";

export default function BusinessAccountRoute({
  children,
}: {
  children: React.ReactNode;
}) {
  const currentUser = useSelector(selectCurrentUser);
  const location = useLocation();

  if (currentUser?.accountMode === "CONSUMER") {
    return (
      <Navigate
        to="/account/onboarding?intent=business"
        state={{ from: location }}
        replace
      />
    );
  }

  return children;
}
