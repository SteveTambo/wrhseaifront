// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import { renderToString } from "react-dom/server";
import {
  StaticRouterProvider,
  createStaticHandler,
  createStaticRouter,
} from "react-router";
import { Provider } from "react-redux";
import { CacheProvider } from "@emotion/react";
import createEmotionServer from "@emotion/server/create-instance";

import { createAppStore } from "./redux/store";
import { serverRoutes } from "./routesConfig";
import { createEmotionCache } from "./lib/emotionCache";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

export async function render(url) {
  const handler = createStaticHandler(serverRoutes);
  const fetchRequest = new Request(url);
  const context = await handler.query(fetchRequest);

  if (context instanceof Response) {
    return { response: context };
  }

  const router = createStaticRouter(handler.dataRoutes, context);

  // routesConfig.jsx ends with `{ path: "*", element: <RouteError /> }`, so an
  // unknown URL is a successful match as far as react-router is concerned and
  // context.statusCode stays 200. worker/index.js then sent 200 with the error
  // page — a "soft 404": the crawler is told the page exists, indexes a thin
  // near-duplicate of every other unknown URL, and keeps spending crawl budget
  // rediscovering them. Verified live: /this-page-does-not-exist,
  // /server/entry-server.js and /ssr-template.html all returned 200 with
  // byte-identical bodies.
  //
  // Detected by inspecting the match rather than giving the catch-all a
  // loader that throws a 404 Response. A loader would be the idiomatic fix,
  // but every route here is deliberately loader-free — that is what lets
  // App.jsx's createBrowserRouter skip window.__staticRouterHydrationData and
  // keeps hydrate={false} below honest. Adding one reintroduces the hydration
  // mismatch class this file spent real effort eliminating.
  const matched = context.matches?.[context.matches.length - 1];
  const status = matched?.route?.path === "*" ? 404 : context.statusCode || 200;

  const store = createAppStore();
  const queryClient = new QueryClient();

  // A fresh cache per render: the extraction below reflects only the styles
  // registered during THIS render, and a cache reused across renders would
  // stop re-emitting a rule once an earlier render had already inserted it.
  const cache = createEmotionCache();
  const { extractCriticalToChunks, constructStyleTagsFromChunks } =
    createEmotionServer(cache);

  const html = renderToString(
    <CacheProvider value={cache}>
      <Provider store={store}>
        <QueryClientProvider client={queryClient}>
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
            <StaticRouterProvider
              router={router}
              context={context}
              hydrate={false}
            />
          </div>
        </QueryClientProvider>
      </Provider>
    </CacheProvider>,
  );

  // Callers must place this in <head>. It replaces the inline <style>
  // elements Emotion would otherwise render as children next to each styled
  // element — nodes the client never renders, which mismatched on hydration.
  // See lib/emotionCache.js.
  const css = constructStyleTagsFromChunks(extractCriticalToChunks(html));

  return { html, css, status };
}
