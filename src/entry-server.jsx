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
      <StaticRouterProvider router={router} context={context} />
    </Provider>
  );

  return { html };
}
