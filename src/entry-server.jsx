import { renderToString } from "react-dom/server";
import { StaticRouterProvider, createStaticHandler, createStaticRouter } from "react-router";
import { Provider } from "react-redux";

import { configureStore, combineReducers } from "@reduxjs/toolkit";
import cartReducer from "./redux/cartReducer";
import authReducer from "./redux/authSlice";
import { serverRoutes } from "./routesConfig";

export async function render(url) {
  const handler = createStaticHandler(serverRoutes);
  const fetchRequest = new Request(url);
  const context = await handler.query(fetchRequest);

  if (context instanceof Response) {
    return { response: context };
  }

  const router = createStaticRouter(handler.dataRoutes, context);

  const rootReducer = combineReducers({
    cart: cartReducer,
    auth: authReducer,
  });

  const store = configureStore({
    reducer: rootReducer,
  });

  const html = renderToString(
    <Provider store={store}>
      {/* The client's createBrowserRouter(routes) in App.jsx never reads
          window.__staticRouterHydrationData (no hydrationData option, and
          no route has a loader), so the default hydrate=true here would
          embed a <script> as a real child of #root that the client's first
          render never produces — a guaranteed hydration mismatch on every
          page. */}
      <StaticRouterProvider router={router} context={context} hydrate={false} />
    </Provider>
  );

  return { html };
}
