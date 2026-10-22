import React from "react";
import { useSelector } from "react-redux";
import { selectCurrentUser, selectIsAuthenticated } from "../redux/authSlice";
import { persistor } from "../redux/store";

// The server cannot read redux-persist's browser storage. Keep auth-dependent
// markup signed out until the first client commit so hydration starts from the
// same tree on both sides, then reveal the restored session.
export default function useHydratedAuth() {
  const user = useSelector(selectCurrentUser);
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const [hydrated, setHydrated] = React.useState(false);

  React.useEffect(() => {
    const activePersistor = persistor;
    if (!activePersistor || activePersistor.getState().bootstrapped) {
      setHydrated(true);
      return undefined;
    }

    let unsubscribe: () => void = () => {};
    unsubscribe = activePersistor.subscribe(() => {
      if (activePersistor.getState().bootstrapped) {
        setHydrated(true);
        unsubscribe();
      }
    });
    return unsubscribe;
  }, []);

  return {
    hydrated,
    user: hydrated ? user : null,
    isAuthenticated: hydrated && isAuthenticated,
  };
}
