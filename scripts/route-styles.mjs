// Which stylesheets a server-rendered page needs before its first paint.
//
// Every page is a lazy route chunk with its own CSS. The server-rendered HTML
// is visible as soon as it arrives, but the chunk's CSS was only requested once
// the entry script had run and the router had asked for the chunk, so each
// page showed unstyled for a moment. Linking the page's CSS from the HTML head
// makes it render-blocking, like the entry stylesheet. The page chunk and its
// own imports are preloaded too, so hydration doesn't wait on a second round
// trip.

/** @typedef {{ file: string, name?: string, css?: string[], imports?: string[], isEntry?: boolean, isDynamicEntry?: boolean }} ManifestChunk */
/** @typedef {Record<string, ManifestChunk>} BuildManifest */

// Route -> the page module and any parent layout modules whose styles are
// required for the first paint. Covers prerendered and request-time pages.
/** @type {Array<[RegExp, string, string[]?]>} */
export const PAGE_MODULES = [
  [/^\/$/, "src/pages/Home/Home"],
  [/^\/area\/[^/]+$/, "src/pages/Area/Area"],
  [/^\/store\/private\/[^/]+$/, "src/pages/Store/Store"],
  [/^\/store\/[^/]+$/, "src/pages/Store/Store"],
  [/^\/product\/[^/]+$/, "src/pages/Product/Product"],
  [/^\/what-is-wrhse$/, "src/pages/WhatIsWrhse/WhatIsWrhse"],
  [/^\/what-is-ivana$/, "src/pages/WhatIsIvana/WhatIsIvana"],
  [/^\/agentic-ai-integration$/, "src/pages/WhatIsAgenticAi/WhatIsAgenticAi"],
  [/^\/status$/, "src/pages/Status/Status"],
  [/^\/contact$/, "src/pages/Contact/Contact"],
  [/^\/terms$/, "src/pages/Legal/Terms"],
  [/^\/privacy$/, "src/pages/Legal/Privacy"],
  [/^\/eula$/, "src/pages/Legal/Eula"],
  [/^\/(?:verify|collect)\/[^/]+$/, "src/pages/Verify/Verify"],
  [/^\/login$/, "src/pages/Login/Login"],
  [/^\/signup$/, "src/pages/Signup/Signup"],
  [/^\/forgot-password$/, "src/pages/ForgotPassword/ForgotPassword"],
  [/^\/reset-password$/, "src/pages/ResetPassword/ResetPassword"],
  [
    /^\/account\/customer\/?$/,
    "src/pages/CustomerWorkspace/CustomerWorkspace",
    ["src/pages/CustomerWorkspace/CustomerAgentAccess"],
  ],
  [
    /^\/account\/customer\/agents\/?$/,
    "src/pages/CustomerWorkspace/CustomerWorkspace",
    ["src/pages/CustomerWorkspace/CustomerAgentAccess"],
  ],
  [
    /^\/account\/customer\/messages\/?$/,
    "src/pages/CustomerWorkspace/CustomerWorkspace",
    ["src/pages/StoreSetup/Messages"],
  ],
  [
    /^\/account\/customer\/docs\/?$/,
    "src/pages/CustomerWorkspace/CustomerWorkspace",
    ["src/pages/CustomerWorkspace/CustomerAgentDocs"],
  ],
  [
    /^\/account\/customer\/whats-new\/?$/,
    "src/pages/CustomerWorkspace/CustomerWorkspace",
    ["src/pages/CustomerWorkspace/CustomerWorkspaceWhatsNew"],
  ],
  [
    /^\/account\/customer\/orders\/?$/,
    "src/pages/CustomerWorkspace/CustomerWorkspace",
    ["src/pages/CustomerWorkspace/CustomerWorkspaceOrders"],
  ],
  [
    /^\/account\/customer\/tickets\/?$/,
    "src/pages/CustomerWorkspace/CustomerWorkspace",
    ["src/pages/CustomerWorkspace/CustomerWorkspaceTickets"],
  ],
];

/**
 * @param {BuildManifest} manifest
 * @param {string} base source path without extension
 * @returns {string | undefined} the manifest key of the page module.
 */
export function pageModuleKey(manifest, base) {
  const own = Object.keys(manifest).find((key) =>
    new RegExp(`^${base}\\.(?:[jt]sx?)$`).test(key),
  );
  if (own) return own;
  // A page chunk that also holds a module its own lazy children import (the
  // Store page and its Donate checkout share an icon) loses its source-path
  // key and is listed as "_<name>-<hash>.js". Accept it only when exactly one
  // dynamic chunk carries the page's name.
  const name = base.split("/").pop();
  const shared = Object.keys(manifest).filter(
    (key) =>
      key.startsWith("_") &&
      manifest[key].isDynamicEntry &&
      manifest[key].name === name,
  );
  return shared.length === 1 ? shared[0] : undefined;
}

/**
 * Stylesheets and chunks to link for a page module. Throws when the module is
 * missing from the manifest, so a rename can't silently bring back the flash.
 * @param {BuildManifest} manifest
 * @param {string | string[]} baseOrBases source paths without extensions
 * @returns {{ css: string[], scripts: string[] }}
 */
export function moduleAssets(manifest, baseOrBases) {
  const bases = Array.isArray(baseOrBases) ? baseOrBases : [baseOrBases];
  /** @param {string} chunkKey @param {Set<string>} into */
  const collect = (chunkKey, into) => {
    const chunk = manifest[chunkKey];
    if (!chunk || into.has(chunkKey)) return;
    into.add(chunkKey);
    for (const dep of chunk.imports ?? []) collect(dep, into);
  };

  // The entry's own CSS and chunks are already linked from the template.
  const entryKey = Object.keys(manifest).find((k) => manifest[k].isEntry);
  const inEntry = new Set();
  if (entryKey) collect(entryKey, inEntry);

  const pageKeys = new Set();
  for (const base of bases) {
    const key = pageModuleKey(manifest, base);
    if (!key) {
      throw new Error(`route-styles: ${base} is not in the build manifest`);
    }
    collect(key, pageKeys);
  }

  const css = new Set();
  const scripts = new Set();
  for (const chunkKey of pageKeys) {
    if (inEntry.has(chunkKey)) continue;
    const chunk = manifest[chunkKey];
    scripts.add(chunk.file);
    for (const file of chunk.css ?? []) css.add(file);
  }
  return { css: [...css], scripts: [...scripts] };
}

/**
 * Blocking stylesheet links followed by chunk preloads.
 * @param {{ css: string[], scripts: string[] }} assets
 */
export function headTags({ css, scripts }) {
  return [
    ...css.map((file) => `<link rel="stylesheet" crossorigin href="/${file}">`),
    ...scripts.map(
      (file) => `<link rel="modulepreload" crossorigin href="/${file}">`,
    ),
  ].join("");
}

/**
 * The table written to dist/route-head.json: a route pattern and its head tags.
 * @param {BuildManifest} manifest
 * @returns {Array<{ pattern: string, tags: string }>}
 */
export function buildRouteHeadTable(manifest) {
  return PAGE_MODULES.map(([pattern, base, additionalBases = []]) => ({
    pattern: pattern.source,
    tags: headTags(moduleAssets(manifest, [base, ...additionalBases])),
  }));
}
