// The size budgets `npm run check:bundle` enforces, and the arithmetic, kept
// apart from the command so a test can drive it.
//
// What a visitor pays is not the raw size of every file in dist/. The static
// module graph and main stylesheet are shared by every route; route chunks are
// loaded only where needed. So the budgets measure:
//   - the stylesheet(s) index.html links, compressed, because every page waits
//     for it;
//   - each other stylesheet, compressed, because a route that loads it pays for
//     it once, and one page ballooning shows here;
//   - the module entry and its static preloads, compressed;
//   - JavaScript, raw, in total and for the largest chunk.
// A total of raw CSS across all routes used to be the gate. It fired on
// harmless growth in pages most visitors never open and said little about
// speed.

export const KB = 1024;

export const LIMITS = {
  // Current production output is about 3.5 MB JS and a 522 KB largest chunk.
  // Raised from 3.45 MB on 2026-10-12 for EVM checkout: ethers is a ~260 KB
  // chunk loaded only when a buyer pays on Base or Polygon, so first-page load
  // is unchanged.
  // The merchant OpenCode setup guide adds roughly 2 KB to the existing
  // route chunks, so leave a small amount of measured room for its payload.
  // 2026-10-18: MUI is no longer one manual chunk. That chunk held every MUI
  // component any route uses, and the entry loaded it on every page (351 KB).
  // Rollup now splits MUI by route, so the first page load drops from about
  // 1006 KB to 780 KB of JS (324 to 259 KB gzipped); the route chunks that
  // share components add a little to the total, hence the extra room.
  // 2026-10-19: every customer and merchant string now comes from the message
  // catalog. The route-only part (merchant console, profile, legal and
  // information pages, 138 KB raw) is its own lazily loaded chunk, so first
  // page load grows only by the storefront messages and the code that reads
  // them (about 22 KB in the entry chunk); the total grows by the whole
  // catalog plus that code.
  // 2026-10-20: Portuguese (Brazil) ships in separate eager storefront and
  // lazy route chunks. The measured production total is 4.15 MB; keep 50 KB
  // of headroom for catalog additions without folding those messages into the
  // initial route chunk.
  // 2026-10-21: Swahili ships the same way, as its own eager and lazy chunks
  // (about 210 KB raw), loaded only for a visitor who picks it, so first-page
  // load is unchanged. The measured production total is 4.39 MB; keep 60 KB
  // of headroom.
  // 2026-10-28: the assigned-team workspace brings measured output to 4.45 MB;
  // leave 10 KB of headroom for small build variations.
  // 2026-10-29: the opt-in agent buyer checkout guide adds about 8 KB across
  // the locale bundles. It is loaded on the agent-integration route, not the
  // initial storefront; keep the same 10 KB of headroom in the aggregate cap.
  // 2026-11-02: French and German add about 470 KB across their eager and
  // route-only locale chunks. They load only when selected, so English's
  // initial route is unchanged; keep 100 KB of aggregate headroom.
  // WalletConnect pairing adds a ~424 KB lazy chunk used only when desktop
  // checkout starts an Arc scan. The 5.49 MB measured total includes it; the
  // initial storefront and largest-chunk budget remain unchanged.
  // 2026-11-30: daily quantity trends add about 5 KB across the status route
  // and localized labels; keep roughly 5 KB of headroom for small changes.
  // 2026-12-01: grouped agent permissions and shared list pagination take the
  // total just over the previous limit; add 5 KB and retain the same headroom.
  // 2026-12-03: the security-patched dependency graph nudges output above the
  // cap; add 5 KB to preserve the same small headroom.
  // 2026-12-10: consumer delivery settings and checkout prefill need another
  // 10 KB across route code and localized labels; keep the same headroom.
  // 2026-12-10: the all-checkout autofill preference adds about 1.5 KB across
  // profile UI, checkout logic and localized labels; preserve a small margin.
  // 2026-12-11: split buyer and merchant agent-key management adds about
  // 15 KB across route code and localized labels; keep roughly 6 KB of margin.
  // 2026-12-13: route-gating navbar APIs and the homepage ad prefetch reduces
  // the shared graph by 93 KB raw / 30 KB gzip. Split overhead nudges the
  // aggregate to 5.64 MB; allow about 10 KB of headroom.
  // 2026-12-13: buyer orders add product metadata fallbacks and PDF receipt
  // handling; measured output is 5.68 MB, so preserve first-view budgets and
  // leave about 15 KB of aggregate headroom.
  // 2026-12-14: responsive customer workspace controls bring output 0.8 KB
  // above the previous cap without changing first-view payloads; keep a small
  // margin for the new route code.
  // 2026-12-29: Arc escrow funding and settlement views add route-only
  // checkout, merchant-order, and lazy locale code. The 2026-12-28 production
  // build measured 5.72 MB; keep about 10 KB of aggregate headroom. Shared
  // and homepage gzip budgets stay unchanged.
  jsTotal: 5.73 * KB * KB,
  largestJs: 600 * KB,
  // The module entry and shared static preloads, compressed.
  initialJsGzip: 240 * KB,
  // The prerendered homepage also preloads its route chunk and static imports.
  // The 2026-12-29 production build measured 281.6 KB after the Arc escrow
  // route additions; keep about 3 KB of headroom for small shared changes.
  homeJsGzip: 285 * KB,
  // Compressed. The main stylesheet is about 40 KB today; 50 KB leaves room for
  // real features and fails on a doubling.
  cssMainGzip: 50 * KB,
  // Compressed. The largest route stylesheet is about 8 KB today.
  cssChunkGzip: 15 * KB,
};

/**
 * @typedef {{ path: string, size: number, gzipSize?: number }} AssetFile
 */

/** @param {string} path */
const nameOf = (path) => path.split(/[\\/]/).pop() ?? path;
/** @param {number} bytes */
const kb = (bytes) => (bytes / KB).toFixed(1);

/**
 * The local stylesheets a page links: what it must load before it paints.
 * @param {string} html
 */
export function linkedStylesheets(html) {
  /** @type {Set<string>} */
  const names = new Set();
  for (const match of html.matchAll(/<link\b[^>]*>/g)) {
    const tag = match[0];
    if (!/rel=["']stylesheet["']/.test(tag)) continue;
    const href = /href=["']([^"']+)["']/.exec(tag)?.[1];
    // Third-party sheets (fonts) are not ours to budget.
    if (href && !/^(https?:)?\/\//.test(href)) names.add(nameOf(href));
  }
  return names;
}

/**
 * The Vite module entry and its static preloads, excluding lazy route chunks.
 * @param {string} html
 */
export function linkedModuleScripts(html) {
  /** @type {Set<string>} */
  const names = new Set();
  /** @param {string} url */
  const addLocalScript = (url) => {
    const clean = url.split(/[?#]/, 1)[0];
    if (!clean || /^(https?:)?\/\//.test(clean) || !/\.js$/i.test(clean))
      return;
    names.add(nameOf(clean));
  };

  for (const match of html.matchAll(/<script\b[^>]*>/gi)) {
    const tag = match[0];
    if (!/\btype=["']module["']/i.test(tag)) continue;
    const src = /\bsrc=["']([^"']+)["']/i.exec(tag)?.[1];
    if (src) addLocalScript(src);
  }
  for (const match of html.matchAll(/<link\b[^>]*>/gi)) {
    const tag = match[0];
    if (!/\brel=["']modulepreload["']/i.test(tag)) continue;
    const href = /\bhref=["']([^"']+)["']/i.exec(tag)?.[1];
    if (href) addLocalScript(href);
  }
  return names;
}

/**
 * @param {{ files: AssetFile[], mainCss: Set<string>, mainJs?: Set<string>, homeJs?: Set<string>, limits?: typeof LIMITS }} input
 */
export function evaluateBudgets({
  files,
  mainCss,
  mainJs,
  homeJs,
  limits = LIMITS,
}) {
  const js = files.filter(({ path }) => path.endsWith(".js"));
  const css = files.filter(({ path }) => path.endsWith(".css"));
  /** @param {AssetFile} file */
  const gzipOf = (file) => file.gzipSize ?? file.size;
  const jsTotal = js.reduce((sum, file) => sum + file.size, 0);
  const largestJs = Math.max(0, ...js.map((file) => file.size));
  const initialJs = mainJs
    ? js.filter((file) => mainJs.has(nameOf(file.path)))
    : [];
  const initialJsGzip = initialJs.reduce((sum, file) => sum + gzipOf(file), 0);
  const homepage = homeJs
    ? js.filter((file) => homeJs.has(nameOf(file.path)))
    : [];
  const homeJsGzip = homepage.reduce((sum, file) => sum + gzipOf(file), 0);
  const main = css.filter((file) => mainCss.has(nameOf(file.path)));
  const routes = css.filter((file) => !mainCss.has(nameOf(file.path)));
  const mainGzip = main.reduce((sum, file) => sum + gzipOf(file), 0);
  const largestRoute = routes.reduce(
    (best, file) => (gzipOf(file) > gzipOf(best) ? file : best),
    routes[0] ?? { path: "", size: 0 },
  );

  const summary = [
    `JS ${(jsTotal / KB / KB).toFixed(2)} MB total, largest chunk ${kb(largestJs)} KB`,
    ...(mainJs ? [`JS shared modules ${kb(initialJsGzip)} KB gzipped`] : []),
    ...(homeJs ? [`JS homepage modules ${kb(homeJsGzip)} KB gzipped`] : []),
    `CSS main stylesheet ${kb(mainGzip)} KB gzipped (${kb(main.reduce((s, f) => s + f.size, 0))} KB raw)`,
    routes.length
      ? `CSS largest route stylesheet ${nameOf(largestRoute.path)} ${kb(gzipOf(largestRoute))} KB gzipped, ${routes.length} route stylesheets`
      : "CSS no route stylesheets",
  ];

  const failures = [];
  if (jsTotal > limits.jsTotal)
    failures.push(
      `JS total ${(jsTotal / KB / KB).toFixed(2)} MB exceeds ${limits.jsTotal / KB / KB} MB`,
    );
  if (largestJs > limits.largestJs)
    failures.push(
      `largest JS chunk ${kb(largestJs)} KB exceeds ${limits.largestJs / KB} KB`,
    );
  if (mainJs && !initialJs.length)
    failures.push("index.html links no JavaScript module entry to measure");
  if (initialJsGzip > limits.initialJsGzip)
    failures.push(
      `shared JavaScript ${kb(initialJsGzip)} KB gzipped exceeds ${limits.initialJsGzip / KB} KB`,
    );
  if (homeJs && homeJsGzip > limits.homeJsGzip)
    failures.push(
      `homepage JavaScript ${kb(homeJsGzip)} KB gzipped exceeds ${limits.homeJsGzip / KB} KB`,
    );
  if (!main.length)
    failures.push(
      "index.html links no stylesheet of ours, so the main stylesheet could not be measured",
    );
  if (mainGzip > limits.cssMainGzip)
    failures.push(
      `main stylesheet ${kb(mainGzip)} KB gzipped exceeds ${limits.cssMainGzip / KB} KB (every page waits for it)`,
    );
  for (const file of routes) {
    if (gzipOf(file) > limits.cssChunkGzip)
      failures.push(
        `route stylesheet ${nameOf(file.path)} ${kb(gzipOf(file))} KB gzipped exceeds ${limits.cssChunkGzip / KB} KB`,
      );
  }
  return { summary, failures };
}
