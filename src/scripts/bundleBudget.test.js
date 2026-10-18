import { describe, expect, it } from "vitest";
import {
  KB,
  LIMITS,
  evaluateBudgets,
  linkedStylesheets,
} from "../../scripts/bundle-budget.mjs";

/**
 * @param {string} name
 * @param {number} gzipKb
 * @param {number} [rawKb]
 */
const css = (name, gzipKb, rawKb = gzipKb * 6) => ({
  path: `dist/assets/${name}`,
  size: rawKb * KB,
  gzipSize: gzipKb * KB,
});
/**
 * @param {string} name
 * @param {number} kb
 */
const js = (name, kb) => ({ path: `dist/assets/${name}`, size: kb * KB });
const main = new Set(["index-abc.css"]);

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
      files: healthy,
      mainCss: main,
    });
    expect(failures).toEqual([]);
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
    // One chunk over its limit, and seven more that push the total past 3.81 MB.
    const files = [
      css("index-abc.css", 40),
      js("big.js", 551),
      ...Array.from({ length: 7 }, (_, i) => js(`part-${i}.js`, 500)),
    ];
    const text = evaluateBudgets({ files, mainCss: main }).failures.join("\n");
    expect(text).toMatch(/largest JS chunk 551\.0 KB exceeds 550 KB/);
    expect(text).toMatch(/JS total .* exceeds 3\.81 MB/);
  });

  it("fails loudly when the page links no stylesheet, rather than passing blind", () => {
    const { failures } = evaluateBudgets({
      files: [css("index-abc.css", 40)],
      mainCss: new Set(),
    });
    expect(failures.join("\n")).toMatch(/could not be measured/);
  });

  it("uses the documented limits", () => {
    expect(LIMITS.cssMainGzip).toBe(50 * KB);
    expect(LIMITS.cssChunkGzip).toBe(15 * KB);
    expect("cssTotal" in LIMITS).toBe(false);
  });
});
