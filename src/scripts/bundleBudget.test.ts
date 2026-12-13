import { describe, expect, it } from "vitest";
import {
  KB,
  LIMITS,
  evaluateBudgets,
  linkedModuleScripts,
  linkedStylesheets,
} from "../../scripts/bundle-budget.mjs";

const css = (name: string, gzipKb: number, rawKb = gzipKb * 6) => ({
  path: `dist/assets/${name}`,
  size: rawKb * KB,
  gzipSize: gzipKb * KB,
});
const js = (name: string, kb: number, gzipKb = kb) => ({
  path: `dist/assets/${name}`,
  size: kb * KB,
  gzipSize: gzipKb * KB,
});
const main = new Set(["index-abc.css"]);

describe("linkedModuleScripts", () => {
  it("measures the entry and local module preloads, not lazy scripts", () => {
    const html = `
      <script src="/early.js"></script>
      <script type="application/ld+json" src="/structured-data.js"></script>
      <script type="module" crossorigin src="/assets/index.js"></script>
      <link rel="modulepreload" crossorigin href="/assets/vendor.js?build=1">
      <link rel="modulepreload" href="https://cdn.example/vendor.js">`;
    expect([...linkedModuleScripts(html)]).toEqual(["index.js", "vendor.js"]);
  });
});

describe("linkedStylesheets", () => {
  it("returns our linked stylesheets and ignores third-party ones", () => {
    const html = `
      <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Open+Sans" />
      <link rel="stylesheet" crossorigin href="/assets/index-abc.css">`;
    expect([...linkedStylesheets(html)]).toEqual(["index-abc.css"]);
  });

  it("finds nothing when no stylesheet is linked", () => {
    expect(linkedStylesheets("<html></html>").size).toBe(0);
  });
});

describe("evaluateBudgets", () => {
  const healthy = [
    js("index.js", 300),
    js("vendor.js", 500),
    css("index-abc.css", 40),
    css("Profile-1.css", 5.5),
    css("StoreSetup-2.css", 7.6),
  ];

  it("passes a build with a lean main stylesheet and small route stylesheets", () => {
    const { failures, summary } = evaluateBudgets({
      files: [
        js("index.js", 300, 100),
        js("vendor.js", 500, 140),
        ...healthy.slice(2),
      ],
      mainCss: main,
      mainJs: new Set(["index.js", "vendor.js"]),
    });
    expect(failures).toEqual([]);
    expect(summary.join("\n")).toMatch(/shared modules 240\.0 KB gzipped/);
    expect(summary.join("\n")).toMatch(/main stylesheet 40\.0 KB gzipped/);
    expect(summary.join("\n")).toMatch(
      /StoreSetup-2\.css 7\.6 KB gzipped, 2 route stylesheets/,
    );
  });

  it("does not fail just because the raw total across every route is large", () => {
    // The case that blocked a deploy: 413 KB raw in total, but nothing a visitor
    // pays for is near a limit.
    const files = [
      css("index-abc.css", 40, 241),
      css("a.css", 7.6, 60),
      css("b.css", 5.5, 45),
      css("c.css", 4, 35),
      css("d.css", 3.4, 34),
    ];
    const total = files.reduce((sum, file) => sum + file.size, 0);
    expect(total).toBeGreaterThan(410 * KB);
    expect(evaluateBudgets({ files, mainCss: main }).failures).toEqual([]);
  });

  it("fails when the stylesheet every page waits for gets too big", () => {
    const files = [css("index-abc.css", 51), css("a.css", 5)];
    const { failures } = evaluateBudgets({ files, mainCss: main });
    expect(failures).toHaveLength(1);
    expect(failures[0]).toMatch(
      /main stylesheet 51\.0 KB gzipped exceeds 50 KB/,
    );
  });

  it("fails when one route's stylesheet balloons, and names it", () => {
    const files = [css("index-abc.css", 40), css("Analytics-9.css", 16)];
    const { failures } = evaluateBudgets({ files, mainCss: main });
    expect(failures).toEqual([
      expect.stringMatching(
        /route stylesheet Analytics-9\.css 16\.0 KB gzipped exceeds 15 KB/,
      ),
    ]);
  });

  it("budgets several linked stylesheets together as the main one", () => {
    const files = [css("index-abc.css", 30), css("critical.css", 25)];
    const { failures } = evaluateBudgets({
      files,
      mainCss: new Set(["index-abc.css", "critical.css"]),
    });
    expect(failures[0]).toMatch(/main stylesheet 55\.0 KB/);
  });

  it("still enforces the JavaScript limits", () => {
    const partKb = LIMITS.jsTotal / KB / 10 + 1;
    const files = [
      css("index-abc.css", 40),
      js("big.js", 601),
      ...Array.from({ length: 10 }, (_, i) => js(`part-${i}.js`, partKb)),
    ];
    const text = evaluateBudgets({ files, mainCss: main }).failures.join("\n");
    expect(text).toMatch(/largest JS chunk 601\.0 KB exceeds 600 KB/);
    const limitMb = String(LIMITS.jsTotal / KB / KB).replace(".", "\\.");
    expect(text).toMatch(new RegExp(`JS total .* exceeds ${limitMb} MB`));
  });

  it("keeps the shared initial JavaScript budget tight", () => {
    const { failures } = evaluateBudgets({
      files: [
        css("index-abc.css", 40),
        js("index.js", 400, 201),
        js("vendor.js", 300, 40),
      ],
      mainCss: main,
      mainJs: new Set(["index.js", "vendor.js"]),
    });
    expect(failures).toEqual([
      expect.stringMatching(
        /shared JavaScript 241\.0 KB gzipped exceeds 240 KB/,
      ),
    ]);
  });

  it("budgets the prerendered homepage separately from shared modules", () => {
    const files = [
      css("index-abc.css", 40),
      js("index.js", 400, 200),
      js("vendor.js", 300, 26.8),
      js("home.js", 80, 49.7),
    ];

    expect(
      evaluateBudgets({
        files,
        mainCss: main,
        mainJs: new Set(["index.js", "vendor.js"]),
        homeJs: new Set(["index.js", "vendor.js", "home.js"]),
      }).failures,
    ).toEqual([]);
    expect(
      evaluateBudgets({
        files: [...files, js("extra.js", 1, 4)],
        mainCss: main,
        mainJs: new Set(["index.js", "vendor.js"]),
        homeJs: new Set(["index.js", "vendor.js", "home.js", "extra.js"]),
      }).failures,
    ).toEqual([
      expect.stringMatching(
        /homepage JavaScript 280\.5 KB gzipped exceeds 280 KB/,
      ),
    ]);
  });

  it("fails loudly when the page links no stylesheet, rather than passing blind", () => {
    const { failures } = evaluateBudgets({
      files: [css("index-abc.css", 40)],
      mainCss: new Set(),
    });
    expect(failures.join("\n")).toMatch(/could not be measured/);
  });

  it("uses the documented limits", () => {
    expect(LIMITS.initialJsGzip).toBe(240 * KB);
    expect(LIMITS.homeJsGzip).toBe(280 * KB);
    expect(LIMITS.cssMainGzip).toBe(50 * KB);
    expect(LIMITS.cssChunkGzip).toBe(15 * KB);
    expect("cssTotal" in LIMITS).toBe(false);
  });
});
