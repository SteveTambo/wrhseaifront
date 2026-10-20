// Checks the built site for the "unstyled HTML flash" classes of bug, without
// starting a server or a browser. Reads dist/ only.
//
//   node scripts/check-prerendered-styles.mjs [--dist <dir>] [--verbose]
//
// For every prerendered page (dist/**/index.html) and the SSR template the
// Worker/server.js use for everything else, it verifies that the <head>:
//   - links the entry stylesheet and entry script the template carries,
//   - links the route's own stylesheets and preloads its chunks, exactly as
//     dist/route-head.json lists them (scripts/route-styles.mjs),
//   - links every stylesheet from <head>, once, entry CSS before route CSS
//     before Emotion's <style> tags (the order the client's Emotion cache
//     leaves them in after hydration),
//   - references no asset that is missing from dist/,
//   - was not rendered as a Suspense skeleton instead of the page.
// And, once for the whole build, that the critical font is preloaded and that
// every @font-face (inline or in a linked stylesheet) sets font-display and
// points at a file that exists.
//
// When dist/.vite/manifest.json is still there (copy-ssr-template.mjs deletes
// it), dist/route-head.json is also compared to what the manifest produces.
// Exit code 1 when anything FAILs; WARN does not fail the run.
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { PAGE_MODULES, buildRouteHeadTable } from "./route-styles.mjs";
import { routeHeadTags } from "../src/lib/routeHead.js";

const PASS = "PASS";
const FAIL = "FAIL";
const WARN = "WARN";
const SKIP_DIRS = new Set(["assets", "downloads", "server", "node_modules"]);
const FONT_DISPLAY_OK = new Set(["swap", "optional", "fallback"]);

/** @param {string[]} argv */
function parseArgs(argv) {
  const options = { dist: "dist", verbose: false };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--dist") options.dist = argv[++i] ?? options.dist;
    else if (argv[i] === "--verbose") options.verbose = true;
  }
  return options;
}

/** @param {string} dir @param {string} root @param {string[]} out */
function findPages(dir, root, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (dir === root && SKIP_DIRS.has(entry.name)) continue;
      findPages(path.join(dir, entry.name), root, out);
    } else if (entry.name === "index.html") {
      out.push(path.join(dir, entry.name));
    }
  }
  return out;
}

/** @param {string} tag @returns {Record<string, string>} */
function attributes(tag) {
  /** @type {Record<string, string>} */
  const attrs = {};
  const re = /([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;
  const body = tag.replace(/^<\w+/, "").replace(/\/?>$/, "");
  for (const m of body.matchAll(re)) {
    attrs[m[1].toLowerCase()] = m[2] ?? m[3] ?? m[4] ?? "";
  }
  return attrs;
}

/** @param {string} html @param {string} name */
function tagsOf(html, name) {
  return [...html.matchAll(new RegExp(`<${name}\\b[^>]*>`, "gi"))].map((m) => ({
    attrs: attributes(m[0]),
    index: m.index ?? 0,
  }));
}

/** @param {string} html */
function splitDocument(html) {
  const headEnd = html.search(/<\/head>/i);
  const cut = headEnd === -1 ? 0 : headEnd;
  return { head: html.slice(0, cut), body: html.slice(cut) };
}

/** Local, root-relative file a URL points at, or null when not checkable. */
function localFile(dist, url) {
  if (!url || !url.startsWith("/") || url.startsWith("//")) return null;
  const clean = decodeURIComponent(url.split(/[?#]/)[0]);
  return path.join(dist, clean);
}

/** @param {string} file */
function isFile(file) {
  try {
    return statSync(file).isFile();
  } catch {
    return false;
  }
}

/** Stylesheet hrefs and Emotion <style> positions, in document order. */
function headFacts(head) {
  const links = tagsOf(head, "link");
  const stylesheets = links
    .filter((l) => l.attrs.rel === "stylesheet")
    .map((l) => ({ href: l.attrs.href, index: l.index }));
  const preloads = links
    .filter((l) => l.attrs.rel === "modulepreload")
    .map((l) => l.attrs.href);
  const emotion = [...head.matchAll(/<style\b[^>]*data-emotion=/gi)].map(
    (m) => m.index ?? 0,
  );
  return { links, stylesheets, preloads, emotion };
}

/** Pulls an href list out of the tags string route-head.json stores. */
function expectedFromTags(tags) {
  const links = tagsOf(tags, "link");
  return {
    css: links
      .filter((l) => l.attrs.rel === "stylesheet")
      .map((l) => l.attrs.href),
    js: links
      .filter((l) => l.attrs.rel === "modulepreload")
      .map((l) => l.attrs.href),
  };
}

/** @param {string} pathname */
function groupOf(pathname) {
  const hit = PAGE_MODULES.find(([pattern]) => pattern.test(pathname));
  return hit ? hit[1].replace(/^src\/pages\//, "") : "(no PAGE_MODULES entry)";
}

const CHECKS = [
  "entryCss",
  "routeCss",
  "preload",
  "order",
  "assets",
  "noSkeleton",
];

/**
 * @param {{ dist: string, template: ReturnType<typeof headFacts>, templateScripts: string[], routeHead: any, html: string, pathname: string, isTemplate: boolean }} ctx
 * @returns {Record<string, { status: string, detail: string[] }>}
 */
function checkPage(ctx) {
  const { dist, template, templateScripts, routeHead, html, pathname } = ctx;
  const { head, body } = splitDocument(html);
  const facts = headFacts(head);
  const hrefs = facts.stylesheets.map((s) => s.href);
  /** @type {Record<string, { status: string, detail: string[] }>} */
  const result = Object.fromEntries(
    CHECKS.map((name) => [name, { status: PASS, detail: [] }]),
  );
  const fail = (/** @type {string} */ check, /** @type {string} */ message) => {
    result[check].status = FAIL;
    result[check].detail.push(message);
  };
  const warn = (/** @type {string} */ check, /** @type {string} */ message) => {
    if (result[check].status === PASS) result[check].status = WARN;
    result[check].detail.push(message);
  };

  // Entry stylesheet and script, as the template carries them.
  const entryCss = template.stylesheets.map((s) => s.href);
  if (!entryCss.length)
    fail("entryCss", "the SSR template links no stylesheet");
  for (const href of entryCss) {
    if (!hrefs.includes(href))
      fail("entryCss", `entry stylesheet ${href} not linked`);
  }
  const scripts = tagsOf(head, "script").map((s) => s.attrs.src);
  for (const src of templateScripts) {
    if (!scripts.includes(src))
      fail("entryCss", `entry script ${src} not linked`);
  }

  // The route's own stylesheets and preloads (the route-head.json entry).
  const tags = routeHeadTags(routeHead, pathname);
  const expected = expectedFromTags(tags);
  if (ctx.isTemplate) {
    // The template is route-agnostic; nothing page specific to demand.
  } else if (!tags) {
    fail("routeCss", "no route-head.json entry matches this path");
  } else {
    if (!expected.css.length)
      warn("routeCss", "route entry lists no stylesheet");
    for (const href of expected.css) {
      if (!hrefs.includes(href))
        fail("routeCss", `route stylesheet ${href} not linked`);
    }
    for (const href of expected.js) {
      if (!facts.preloads.includes(href))
        fail("preload", `chunk ${href} not preloaded`);
    }
    if (!expected.js.length)
      warn("preload", "route entry lists no chunk preload");
  }

  // Each stylesheet once, in <head> only, entry < route < Emotion.
  const dupes = hrefs.filter((h, i) => hrefs.indexOf(h) !== i);
  for (const href of new Set(dupes)) fail("order", `${href} is linked twice`);
  if (/<link\b[^>]*rel=["']?stylesheet/i.test(body))
    fail("order", "a stylesheet is linked outside <head>");
  const lastEntry = Math.max(
    -1,
    ...facts.stylesheets
      .filter((s) => entryCss.includes(s.href))
      .map((s) => s.index),
  );
  const routeIdx = facts.stylesheets
    .filter((s) => expected.css.includes(s.href))
    .map((s) => s.index);
  if (routeIdx.some((i) => i < lastEntry))
    fail("order", "a route stylesheet comes before the entry stylesheet");
  const lastRoute = Math.max(-1, ...routeIdx);
  if (facts.emotion.some((i) => i < lastRoute))
    fail(
      "order",
      "Emotion <style> precedes route CSS (the client moves it after, restyling at hydration)",
    );

  // Nothing referenced is missing.
  const referenced = [
    ...facts.links
      .filter(
        (l) => !["canonical", "alternate", "preconnect"].includes(l.attrs.rel),
      )
      .map((l) => l.attrs.href),
    ...tagsOf(head, "script").map((s) => s.attrs.src),
    ...tagsOf(body, "img").map((i) => i.attrs.src),
    ...tagsOf(body, "script").map((s) => s.attrs.src),
  ];
  for (const url of new Set(referenced)) {
    const file = localFile(dist, url);
    if (file && !isFile(file)) fail("assets", `missing ${url}`);
  }

  // A page rendered as the skeleton fallback is not the page.
  if (/<!--\$!-->/.test(html) || /class="[^"]*routeSkeleton/.test(html))
    fail("noSkeleton", "server HTML is the Suspense skeleton, not the page");
  if (!ctx.isTemplate && /<div id="root"><\/div>/.test(html))
    fail("noSkeleton", "#root is empty (server render failed or was skipped)");
  return result;
}

/** CSS files linked anywhere, parsed once for fonts and url() targets. */
function checkCssFiles(dist, cssHrefs) {
  const problems = [];
  let faces = 0;
  for (const href of cssHrefs) {
    const file = localFile(dist, href);
    if (!file || !isFile(file)) continue;
    const css = readFileSync(file, "utf-8");
    for (const m of css.matchAll(/@font-face\s*\{[^}]*\}/g)) {
      faces++;
      const display = m[0].match(/font-display\s*:\s*([\w-]+)/)?.[1];
      const family = m[0].match(/font-family\s*:\s*([^;}]+)/)?.[1]?.trim();
      if (!display || !FONT_DISPLAY_OK.has(display))
        problems.push(
          `${href}: @font-face ${family} has font-display ${display ?? "(none)"}`,
        );
    }
    for (const m of css.matchAll(/url\(\s*(['"]?)([^'")]+)\1\s*\)/g)) {
      const url = m[2];
      if (/^(data:|https?:|#|\/\/)/.test(url)) continue;
      const target = url.startsWith("/")
        ? localFile(dist, url)
        : path.join(
            path.dirname(file),
            decodeURIComponent(url.split(/[?#]/)[0]),
          );
      if (target && !isFile(target))
        problems.push(`${href}: url(${url}) is missing`);
    }
  }
  return { problems, faces };
}

/** Fonts the template declares and preloads. */
function checkFonts(dist, templateHtml) {
  const rows = [];
  const { head } = splitDocument(templateHtml);
  const facts = headFacts(head);
  const preloaded = facts.links.filter(
    (l) => l.attrs.rel === "preload" && l.attrs.as === "font",
  );
  rows.push(
    preloaded.length
      ? {
          name: "critical font preloaded",
          status: PASS,
          detail: preloaded.map((l) => l.attrs.href).join(", "),
        }
      : {
          name: "critical font preloaded",
          status: FAIL,
          detail: "no <link rel=preload as=font> in the template",
        },
  );
  const badPreload = preloaded.filter(
    (l) =>
      !("crossorigin" in l.attrs) ||
      l.attrs.type !== "font/woff2" ||
      !isFile(localFile(dist, l.attrs.href) ?? ""),
  );
  rows.push(
    badPreload.length
      ? {
          name: "font preload usable",
          status: FAIL,
          detail: badPreload
            .map(
              (l) =>
                `${l.attrs.href} (needs crossorigin, type=font/woff2, an existing file)`,
            )
            .join("; "),
        }
      : {
          name: "font preload usable",
          status: PASS,
          detail: "crossorigin, woff2, file exists",
        },
  );

  const inlineCss = [
    ...head.matchAll(
      /<style\b(?![^>]*data-emotion)[^>]*>([\s\S]*?)<\/style>/gi,
    ),
  ]
    .map((m) => m[1])
    .join("\n");
  const faces = [...inlineCss.matchAll(/@font-face\s*\{[^}]*\}/g)].map(
    (m) => m[0],
  );
  const noDisplay = faces.filter(
    (f) =>
      !FONT_DISPLAY_OK.has(f.match(/font-display\s*:\s*([\w-]+)/)?.[1] ?? ""),
  );
  rows.push(
    !faces.length
      ? {
          name: "inline @font-face",
          status: FAIL,
          detail: "the template declares no @font-face",
        }
      : noDisplay.length
        ? {
            name: "inline @font-face",
            status: FAIL,
            detail: `${noDisplay.length} of ${faces.length} lack font-display`,
          }
        : {
            name: "inline @font-face",
            status: PASS,
            detail: `${faces.length} declared, all with font-display`,
          },
  );
  const sources = faces.flatMap((f) =>
    [...f.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)].map((m) => m[1]),
  );
  const missing = sources.filter((s) => !isFile(localFile(dist, s) ?? ""));
  rows.push(
    missing.length
      ? { name: "font files exist", status: FAIL, detail: missing.join(", ") }
      : {
          name: "font files exist",
          status: PASS,
          detail: `${sources.length} file(s)`,
        },
  );
  const unmatched = preloaded.filter((l) => !sources.includes(l.attrs.href));
  rows.push(
    unmatched.length
      ? {
          name: "preload matches a @font-face",
          status: FAIL,
          detail: unmatched.map((l) => l.attrs.href).join(", "),
        }
      : {
          name: "preload matches a @font-face",
          status: PASS,
          detail: "preloaded file is declared",
        },
  );
  rows.push(
    /font-family:\s*["']?Open Sans/i.test(inlineCss)
      ? {
          name: "base font set before CSS loads",
          status: PASS,
          detail: "inline * rule uses Open Sans",
        }
      : {
          name: "base font set before CSS loads",
          status: WARN,
          detail: "no inline font-family rule found",
        },
  );
  return rows;
}

/** @param {string[][]} rows */
function printTable(rows) {
  const widths = rows[0].map((_, c) =>
    Math.max(...rows.map((r) => r[c].length)),
  );
  const line = (/** @type {string[]} */ r) =>
    r
      .map((cell, c) => cell.padEnd(widths[c]))
      .join("  ")
      .trimEnd();
  console.log(line(rows[0]));
  console.log(widths.map((w) => "-".repeat(w)).join("  "));
  for (const row of rows.slice(1)) console.log(line(row));
}

function main() {
  const { dist: distArg, verbose } = parseArgs(process.argv.slice(2));
  const dist = path.resolve(distArg);
  if (!existsSync(path.join(dist, "index.html"))) {
    console.error(
      `check-prerendered-styles: ${dist}/index.html not found. Build first.`,
    );
    process.exit(2);
  }
  const templatePath = existsSync(path.join(dist, "ssr-template.html"))
    ? path.join(dist, "ssr-template.html")
    : path.join(dist, "index.html");
  const templateHtml = readFileSync(templatePath, "utf-8");
  const templateHead = splitDocument(templateHtml).head;
  const template = headFacts(templateHead);
  const templateScripts = tagsOf(templateHead, "script")
    .filter((s) => s.attrs.type === "module" && s.attrs.src)
    .map((s) => s.attrs.src);

  const routeHeadPath = path.join(dist, "route-head.json");
  /** @type {Array<{ pattern: string, tags: string }>} */
  const routeHead = existsSync(routeHeadPath)
    ? JSON.parse(readFileSync(routeHeadPath, "utf-8"))
    : [];

  /** @type {Array<{ name: string, status: string, detail: string }>} */
  const globals = [];
  globals.push(
    routeHead.length
      ? {
          name: "dist/route-head.json",
          status: PASS,
          detail: `${routeHead.length} route entries`,
        }
      : {
          name: "dist/route-head.json",
          status: FAIL,
          detail: "missing or empty: pages would paint unstyled",
        },
  );
  const emptyRoutes = routeHead.filter((r) => !/rel="stylesheet"/.test(r.tags));
  globals.push(
    emptyRoutes.length
      ? {
          name: "every route entry has CSS",
          status: WARN,
          detail: emptyRoutes.map((r) => r.pattern).join(", "),
        }
      : { name: "every route entry has CSS", status: PASS, detail: "" },
  );
  const patterns = new Set(routeHead.map((r) => r.pattern));
  const uncovered = PAGE_MODULES.filter(([p]) => !patterns.has(p.source));
  globals.push(
    uncovered.length
      ? {
          name: "PAGE_MODULES all in route-head",
          status: FAIL,
          detail: uncovered.map(([p]) => p.source).join(", "),
        }
      : {
          name: "PAGE_MODULES all in route-head",
          status: PASS,
          detail: `${PAGE_MODULES.length} routes`,
        },
  );
  const manifestPath = path.join(dist, ".vite", "manifest.json");
  if (existsSync(manifestPath)) {
    let status = PASS;
    let detail = "route-head.json matches the manifest";
    try {
      const fresh = buildRouteHeadTable(
        JSON.parse(readFileSync(manifestPath, "utf-8")),
      );
      if (JSON.stringify(fresh) !== JSON.stringify(routeHead)) {
        status = FAIL;
        detail =
          "route-head.json differs from what the manifest produces (stale)";
      }
    } catch (err) {
      status = FAIL;
      detail = `manifest rejected: ${err instanceof Error ? err.message : err}`;
    }
    globals.push({ name: "manifest vs route-head.json", status, detail });
  } else {
    globals.push({
      name: "manifest vs route-head.json",
      status: WARN,
      detail:
        "dist/.vite/manifest.json already removed; checked against route-head.json only",
    });
  }

  // Pages.
  const pageFiles = findPages(dist, dist);
  /** @type {Map<string, Record<string, { pass: number, warn: number, fail: number }> & { count?: number }>} */
  const groups = new Map();
  /** @type {string[]} */
  const failures = [];
  const cssSeen = new Set(template.stylesheets.map((s) => s.href));
  const run = (
    /** @type {string} */ file,
    /** @type {boolean} */ isTemplate,
  ) => {
    const html = readFileSync(file, "utf-8");
    const rel = path.relative(dist, file).split(path.sep).join("/");
    const pathname = isTemplate
      ? "/"
      : "/" + rel.replace(/(^|\/)index\.html$/, "").replace(/\/$/, "");
    const label = isTemplate ? "(ssr-template.html)" : groupOf(pathname);
    const result = checkPage({
      dist,
      template,
      templateScripts,
      routeHead,
      html,
      pathname,
      isTemplate,
    });
    const group = groups.get(label) ?? Object.assign({}, { count: 0 });
    group.count = (group.count ?? 0) + 1;
    for (const check of CHECKS) {
      const cell = group[check] ?? { pass: 0, warn: 0, fail: 0 };
      const status = result[check].status;
      if (status === FAIL) cell.fail++;
      else if (status === WARN) cell.warn++;
      else cell.pass++;
      group[check] = cell;
      if (status !== PASS && (verbose || status === FAIL)) {
        for (const d of result[check].detail)
          failures.push(`${status} ${rel} [${check}] ${d}`);
      }
    }
    groups.set(label, group);
    for (const l of headFacts(splitDocument(html).head).stylesheets)
      cssSeen.add(l.href);
  };
  run(templatePath, true);
  for (const file of pageFiles) run(file, false);

  const { problems, faces } = checkCssFiles(dist, [...cssSeen]);
  globals.push(
    problems.length
      ? {
          name: "linked CSS fonts and url()",
          status: FAIL,
          detail: `${problems.length} problem(s), first: ${problems[0]}`,
        }
      : {
          name: "linked CSS fonts and url()",
          status: PASS,
          detail: `${cssSeen.size} stylesheets, ${faces} @font-face, all with font-display and existing files`,
        },
  );
  globals.push(...checkFonts(dist, templateHtml));

  // Report.
  const cell = (
    /** @type {{pass:number,warn:number,fail:number}|undefined} */ c,
  ) =>
    !c
      ? "-"
      : c.fail
        ? `FAIL ${c.fail}/${c.pass + c.warn + c.fail}`
        : c.warn
          ? `WARN ${c.warn}`
          : PASS;
  const rows = [["route", "pages", ...CHECKS]];
  for (const [label, group] of [...groups].sort((a, b) =>
    a[0].localeCompare(b[0]),
  )) {
    rows.push([
      label,
      String(group.count),
      ...CHECKS.map((c) => cell(group[c])),
    ]);
  }
  console.log(
    `\nPrerendered pages in ${path.relative(process.cwd(), dist) || "."} (${pageFiles.length} pages + template)\n`,
  );
  printTable(rows);
  console.log("\nBuild-wide checks\n");
  printTable([
    ["check", "status", "detail"],
    ...globals.map((g) => [g.name, g.status, g.detail]),
  ]);

  const failed = failures.filter((f) => f.startsWith(FAIL));
  const globalFailed = globals.filter((g) => g.status === FAIL);
  if (failures.length) {
    const shown = verbose ? failures : failures.slice(0, 25);
    console.log(
      `\n${verbose ? "Details" : "First details"} (${failures.length}):`,
    );
    for (const f of shown) console.log(`  ${f}`);
    if (shown.length < failures.length)
      console.log(
        `  ... ${failures.length - shown.length} more (--verbose for all)`,
      );
  }
  for (const g of globalFailed) console.log(`  FAIL ${g.name}: ${g.detail}`);
  if (problems.length > 1) {
    for (const p of problems.slice(0, 10)) console.log(`  FAIL css: ${p}`);
  }

  const total = failed.length + globalFailed.length;
  console.log(
    total ? `\nRESULT: FAIL (${total} failing check(s))` : "\nRESULT: PASS",
  );
  process.exit(total ? 1 : 0);
}

main();
