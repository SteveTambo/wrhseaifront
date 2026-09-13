import { renderToString } from "react-dom/server";
import { StaticRouterProvider, createStaticHandler, createStaticRouter } from "react-router";
import { Provider } from "react-redux";
import { CacheProvider } from "@emotion/react";
import createEmotionServer from "@emotion/server/create-instance";

import { configureStore, combineReducers } from "@reduxjs/toolkit";
import cartReducer from "./redux/cartReducer";
import authReducer from "./redux/authSlice";
import { serverRoutes } from "./routesConfig";
import { createEmotionCache } from "./lib/emotionCache";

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

  // A fresh cache per render: the extraction below reflects only the styles
  // registered during THIS render, and a cache reused across renders would
  // stop re-emitting a rule once an earlier render had already inserted it.
  const cache = createEmotionCache();
  const { extractCriticalToChunks, constructStyleTagsFromChunks } = createEmotionServer(cache);

  const html = renderToString(
    <CacheProvider value={cache}>
      <Provider store={store}>
        {/* This bare <div> mirrors the one App.jsx wraps its RouterProvider
            in. The client mounts <App />, so its tree is #root > div >
            div.app; without this the server's would be #root > div.app —
            misaligned at the very top, which cascades into a mismatch at
            every element below. App.jsx can't be rendered here directly
            because it builds a createBrowserRouter, which needs a DOM. If
            that wrapper changes there, it has to change here too. */}
        <div>
          {/* The client's createBrowserRouter(routes) in App.jsx never reads
              window.__staticRouterHydrationData (no hydrationData option, and
              no route has a loader), so the default hydrate=true here would
              embed a <script> as a real child of #root that the client's
              first render never produces — a mismatch on every page. */}
          <StaticRouterProvider router={router} context={context} hydrate={false} />
        </div>
      </Provider>
    </CacheProvider>
  );

  // Callers must place this in <head>. It replaces the inline <style>
  // elements Emotion would otherwise render as children next to each styled
  // element — nodes the client never renders, which mismatched on hydration.
  // See lib/emotionCache.js.
  const css = constructStyleTagsFromChunks(extractCriticalToChunks(html));

  return { html, css };
}
