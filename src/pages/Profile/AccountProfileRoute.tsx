import { Navigate } from "react-router-dom";
import { useSelector } from "react-redux";
import { selectCurrentUser } from "../../redux/authSlice";
import Profile from "./Profile";

export default function AccountProfileRoute() {
  const currentUser = useSelector(selectCurrentUser);
  return currentUser?.accountMode === "CONSUMER" ? (
    <Navigate to="/account/customer" replace />
  ) : (
    <Profile />
  );
}
