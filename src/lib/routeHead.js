// @ts-check

/**
 * Head markup (route stylesheets and chunk preloads) for a page, from the table
 * scripts/copy-ssr-template.mjs writes to dist/route-head.json at build time.
 * Linked from the HTML head, a page's CSS blocks the first paint, so server
 * rendered markup never shows unstyled while a lazy route chunk loads.
 * @param {ReadonlyArray<{ pattern: string, tags: string }> | undefined} table
 * @param {string} pathname
 */
export function routeHeadTags(table, pathname) {
  const entry = table?.find(({ pattern }) =>
    new RegExp(pattern).test(pathname),
  );
  return entry?.tags ?? "";
}

/**
 * @param {string} html
 * @param {string} tags
 */
export function injectHeadTags(html, tags) {
  return tags ? html.replace("</head>", () => `${tags}</head>`) : html;
}
