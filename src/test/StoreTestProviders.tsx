import type { ReactNode } from "react";
import type { Store as ReduxStore } from "redux";
import { Provider } from "react-redux";
import { AccountQueryProvider } from "../lib/accountQueryScope";
import { store as defaultStore } from "../redux/store";

export default function StoreTestProviders({
  children,
  store = defaultStore,
}: {
  children: ReactNode;
  store?: ReduxStore;
}) {
  return (
    <Provider store={store}>
      <AccountQueryProvider>{children}</AccountQueryProvider>
    </Provider>
  );
}
