import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// Automated WCAG 2.1 A/AA checks with axe-core on the pages a visitor or
// merchant meets first. Hermetic like the other smoke tests: every API call
// is intercepted, so no backend is needed.
//
// axe finds roughly a third of accessibility problems (contrast, names, roles,
// landmarks, ARIA misuse). It does not replace keyboard and screen-reader
// testing, but it stops the mechanical regressions.
//
// Known violations are listed in KNOWN_VIOLATIONS by rule and page, so the
// suite is green today and still fails on anything new. Fix one, delete its
// entry. An entry that no longer reproduces fails the run, like the other
// baselines in this repo (typecheck-baseline.json, stylelint-baseline.json).

const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

/** @type {Record<string, string[]>} page name -> axe rule ids to tolerate */
const KNOWN_VIOLATIONS = {};

function json(route, body, status = 200) {
  return route.fulfill({
    status,
    contentType: "application/json",
    body: JSON.stringify(body),
  });
}

test.beforeEach(async ({ page }) => {
  // Scan settled colors, not the intermediate opacity frames of page reveals.
  // The reduced-motion stylesheet resolves reveal content as fully visible.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.origin === "http://127.0.0.1:4173") return route.continue();
    if (
      ["http://127.0.0.1:1337", "http://127.0.0.1:1338"].includes(url.origin) &&
      url.pathname.startsWith("/api/")
    )
      return json(route, { data: [] });
    return route.abort();
  });
  await page.route("http://127.0.0.1:1337/api/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith("/country")) return json(route, { country_code: "KE" });
    if (path.endsWith("/areas")) return json(route, { data: [] });
    if (path.endsWith("/account/me") || path.endsWith("/auth/me"))
      return json(route, { message: "Unauthorized" }, 401);
    return json(route, { data: [] });
  });
});

async function scan(page, name) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(WCAG_TAGS)
    .analyze();
  const known = new Set(KNOWN_VIOLATIONS[name] ?? []);
  const found = new Set(violations.map((violation) => violation.id));

  const unexpected = violations.filter((violation) => !known.has(violation.id));
  expect(
    unexpected.map(
      ({ id, impact, help, nodes }) =>
        `${id} (${impact}): ${help}\n` +
        nodes
          .slice(0, 3)
          .map((node) => `    ${node.target.join(" ")}`)
          .join("\n"),
    ),
    `New accessibility violations on ${name}`,
  ).toEqual([]);

  const fixed = [...known].filter((id) => !found.has(id));
  expect(
    fixed,
    `${name}: these violations no longer reproduce, remove them from KNOWN_VIOLATIONS`,
  ).toEqual([]);
}

const PUBLIC_PAGES = [
  ["home", "/"],
  ["login", "/login"],
  ["signup", "/signup"],
  ["forgot password", "/forgot-password"],
  ["contact", "/contact"],
  ["terms", "/terms"],
  ["what is WRHSE", "/what-is-wrhse"],
];

for (const [name, path] of PUBLIC_PAGES) {
  test(`${name} has no new accessibility violations`, async ({ page }) => {
    await page.goto(path, { waitUntil: "domcontentloaded" });
    await expect(page.locator("main").first()).toBeVisible();
    await scan(page, name);
  });
}

test("the wallet picker dialog has no new accessibility violations", async ({
  page,
}) => {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Connect Wallet" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await scan(page, "wallet picker");
});

test("the assistant panel has no new accessibility violations", async ({
  page,
}) => {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Open assistant" }).click();
  await expect(
    page.getByRole("dialog", { name: "WRHSE assistant" }),
  ).toBeVisible();
  await scan(page, "assistant");
});

test("the assistant keeps mobile zoom available while its input is focused", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const viewport = page.locator('meta[name="viewport"]');
  const originalViewport = await viewport.getAttribute("content");
  expect(originalViewport).toBeTruthy();
  await page.getByRole("button", { name: "Open assistant" }).click();
  const input = page.getByRole("textbox", { name: "Your question" });
  await expect(input).toHaveCSS("font-size", "16px");
  await expect(input).toHaveCSS("touch-action", "manipulation");
  await input.focus();
  await expect(viewport).toHaveAttribute("content", originalViewport);
  await page
    .getByRole("dialog", { name: "WRHSE assistant" })
    .getByRole("button", { name: "Close assistant" })
    .click();
  await expect(viewport).toHaveAttribute("content", originalViewport);
});
