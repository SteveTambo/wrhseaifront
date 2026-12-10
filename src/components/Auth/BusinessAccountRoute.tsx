import { Navigate } from "react-router-dom";
import { useSelector } from "react-redux";
import { selectCurrentUser } from "../../redux/authSlice";

export default function BusinessAccountRoute({
  children,
}: {
  children: React.ReactNode;
}) {
  const currentUser = useSelector(selectCurrentUser);

  if (currentUser?.accountMode === "CONSUMER") {
    return <Navigate to="/account/customer" replace />;
  }

  return children;
}
