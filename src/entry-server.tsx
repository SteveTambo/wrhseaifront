import { renderToString } from "react-dom/server";
import {
  StaticRouterProvider,
  createStaticHandler,
  createStaticRouter,
} from "react-router";
import { Provider } from "react-redux";
import { CacheProvider } from "@emotion/react";
import { ThemeProvider } from "@mui/material/styles";
import { muiTheme } from "./lib/muiTheme";
import createEmotionServer from "@emotion/server/create-instance";

import { createAppStore } from "./redux/store";
import { serverRoutes } from "./serverRoutesConfig";
import { createEmotionCache } from "./lib/emotionCache";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

export async function render(
  url: string,
): Promise<
  { response: Response } | { html: string; css: string; status: number }
> {
  const handler = createStaticHandler(serverRoutes);
  const fetchRequest = new Request(url);
  const context = await handler.query(fetchRequest);

  if (context instanceof Response) {
    return { response: context };
  }

  const router = createStaticRouter(handler.dataRoutes, context);

  // The "*" catch-all counts as a match, so detect it here and return 404.
  // Otherwise unknown URLs are served as 200 soft 404s and get indexed.
  // Not done with a throwing loader, because routes have no loaders; that's
  // what keeps hydrate={false} below correct.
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
      <ThemeProvider theme={muiTheme}>
        <Provider store={store}>
          <QueryClientProvider client={queryClient}>
            {/* Mirrors the <div> App.jsx wraps its RouterProvider in, so the
            server tree matches the client (#root > div > div.app). Keep the two
            in sync. */}
            <div>
              {/* The client never reads __staticRouterHydrationData, so don't emit
              it; the extra <script> inside #root would break hydration. */}
              <StaticRouterProvider
                router={router}
                context={context}
                hydrate={false}
              />
            </div>
          </QueryClientProvider>
        </Provider>
      </ThemeProvider>
    </CacheProvider>,
  );

  // Goes in <head>. Replaces the inline <style> tags Emotion would render
  // next to elements, which the client doesn't produce (lib/emotionCache.js).
  const css = constructStyleTagsFromChunks(extractCriticalToChunks(html));

  return { html, css, status };
}
