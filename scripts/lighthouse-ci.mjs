import { spawn, spawnSync } from "node:child_process";
import { createServer } from "node:http";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { chromium as playwrightChromium } from "@playwright/test";
import lighthouse from "lighthouse";
import { launch } from "chrome-launcher";

const root = fileURLToPath(new URL("../", import.meta.url));
const config = JSON.parse(
  await readFile(new URL("../.lighthouserc.json", import.meta.url), "utf8"),
);
const reportDirectory = `${root}/.lighthouseci`;
const previewUrl = "http://127.0.0.1:4174/";
const apiPort = 4175;
const routes = config.routes.filter(
  (route) =>
    !process.env.LIGHTHOUSE_ROUTE ||
    route.path === process.env.LIGHTHOUSE_ROUTE,
);
const profiles = config.profiles.filter(
  (profile) =>
    !process.env.LIGHTHOUSE_PROFILE ||
    profile.name === process.env.LIGHTHOUSE_PROFILE,
);
const runs = Number(process.env.LIGHTHOUSE_RUNS || config.runsPerProfile);
if (!routes.length || !profiles.length || !Number.isInteger(runs) || runs < 1) {
  throw new Error(
    "Invalid Lighthouse filter. Check LIGHTHOUSE_ROUTE, LIGHTHOUSE_PROFILE, and LIGHTHOUSE_RUNS.",
  );
}
const environment = {
  ...process.env,
  // Client-only routes run the same required-config guard as production.
  VITE_API_URL: `http://127.0.0.1:${apiPort}/api`,
  VITE_CREATE_INTENT_URL: `http://127.0.0.1:${apiPort}/api/webthree/create-payment-intent`,
  VITE_PAYMENTS_API_URL: `http://127.0.0.1:${apiPort}/api`,
  VITE_SOLANA_CLUSTER: "mainnet",
  VITE_USDC_MINT_ADDRESS: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
  VITE_PUBLIC_SITE_URL: "http://127.0.0.1:4174",
  VITE_EVM_CHECKOUT: "false",
  VITE_SENTRY_DSN: "",
  WRHSE_PRODUCTION_CONFIG_OVERRIDES: "true",
};

const buildSteps = [
  ["node_modules/vite/bin/vite.js", "build"],
  [
    "node_modules/vite/bin/vite.js",
    "build",
    "--ssr",
    "src/entry-server.tsx",
    "--outDir",
    "dist/server",
  ],
  ["scripts/copy-ssr-template.mjs"],
];
for (const args of buildSteps) {
  const result = spawnSync(process.execPath, args, {
    cwd: root,
    env: environment,
    stdio: "inherit",
  });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}

const mockApi = createServer((request, response) => {
  response.setHeader(
    "Access-Control-Allow-Origin",
    request.headers.origin ?? "http://127.0.0.1:4174",
  );
  response.setHeader("Access-Control-Allow-Credentials", "true");
  response.setHeader("Vary", "Origin");
  response.setHeader(
    "Access-Control-Allow-Methods",
    "GET, POST, PUT, PATCH, DELETE, OPTIONS",
  );
  response.setHeader(
    "Access-Control-Allow-Headers",
    "Content-Type, Authorization, X-Requested-With",
  );
  response.setHeader("Cache-Control", "no-store");
  if (request.method === "OPTIONS") {
    response.writeHead(204).end();
    return;
  }
  const requestUrl = new URL(request.url, `http://127.0.0.1:${apiPort}`);
  const path = requestUrl.pathname;
  let body = { data: [] };
  if (path === "/api/country") {
    body = { country_code: "KE" };
  } else if (path === "/api/areas") {
    body = {
      data: [{ id: 1, slug: "cinema", name: "Cinema" }],
    };
  } else if (path === "/api/products/9001") {
    body = {
      data: {
        id: 9001,
        title: "Lighthouse Sample Product",
        description: "A small, deterministic product listing for Lighthouse.",
        price: 12,
        quantity: 8,
        tenantSlug: "lighthouse-shop",
        img: "/img/hero-1-800.webp",
        categories: [],
        acceptedPaymentMethods: ["USDC"],
      },
    };
  } else if (path === "/api/stores/lighthouse-shop") {
    body = {
      data: {
        id: 1,
        tenantSlug: "lighthouse-shop",
        name: "Lighthouse Sample Shop",
        description: "A deterministic public store used for Lighthouse audits.",
      },
    };
  } else if (path === "/api/stores") {
    body = {
      data: [
        {
          id: 1,
          tenantSlug: "lighthouse-shop",
          name: "Lighthouse Sample Shop",
          description:
            "A deterministic public store used for Lighthouse audits.",
          bannerUrl: "/img/hero-1-800.webp",
          logoUrl: "/img/hero-1-800.webp",
        },
      ],
    };
  } else if (path === "/api/products/9001/reviews") {
    body = {
      data: { reviews: [], averageRating: null, totalCount: 0 },
    };
  } else if (
    path === "/api/products" &&
    requestUrl.searchParams.get("tenantSlug") === "lighthouse-shop"
  ) {
    body = {
      data: Array.from({ length: 6 }, (_, index) => ({
        id: 9100 + index,
        title: `Lighthouse Shop Item ${index + 1}`,
        description: "A deterministic catalog item used for Lighthouse audits.",
        price: 12 + index,
        quantity: 8,
        tenantSlug: "lighthouse-shop",
        img: "/img/hero-1-800.webp",
        categories: [{ id: 9201, title: "Apparel" }],
        acceptedPaymentMethods: ["USDC"],
      })),
    };
  } else if (
    path === "/api/categories" &&
    requestUrl.searchParams.get("tenantSlug") === "lighthouse-shop"
  ) {
    body = {
      data: [
        { id: 9201, title: "Apparel", img: "/img/category-muse-02.webp" },
        { id: 9202, title: "Accessories", img: "/img/category-muse-04.webp" },
        { id: 9203, title: "Home goods", img: "/img/category-muse-10.webp" },
      ],
    };
  } else if (
    path === "/api/sub-categories" &&
    requestUrl.searchParams.get("tenantSlug") === "lighthouse-shop"
  ) {
    body = {
      data: [
        { id: 9301, title: "Tops", categoryId: 9201 },
        { id: 9302, title: "Bags", categoryId: 9202 },
        { id: 9303, title: "Decor", categoryId: 9203 },
      ],
    };
  } else if (path === "/api/products") {
    body = {
      data: [
        {
          id: 9001,
          title: "Lighthouse Sample Product",
          price: 12,
          quantity: 8,
          tenantSlug: "lighthouse-shop",
          img: "/img/hero-1-800.webp",
          categories: [],
          acceptedPaymentMethods: ["USDC"],
        },
      ],
    };
  }
  response.writeHead(200, {
    "Content-Type": "application/json; charset=utf-8",
  });
  response.end(JSON.stringify(body));
});

await new Promise((resolve, reject) => {
  mockApi.once("error", reject);
  mockApi.listen(apiPort, "127.0.0.1", resolve);
});

// Do not use spawnSync here: prerender requests this in-process API, and a
// synchronous child would block the event loop that must answer those requests.
try {
  const prerender = spawn(
    process.execPath,
    ["--experimental-strip-types", "scripts/prerender.mjs"],
    {
      cwd: root,
      env: environment,
      stdio: "inherit",
    },
  );
  await new Promise((resolve, reject) => {
    prerender.once("error", reject);
    prerender.once("exit", (code) => {
      if (code === 0) resolve();
      else
        reject(new Error(`Prerender exited with status ${code ?? "unknown"}.`));
    });
  });
} catch (error) {
  mockApi.close();
  throw error;
}

const webServer = spawn(process.execPath, ["server.js", "--lighthouse-ci"], {
  cwd: root,
  env: { ...environment, NODE_ENV: "production", PORT: "4174" },
  stdio: "inherit",
});

let stopping = false;
const stopServers = () => {
  if (stopping) return;
  stopping = true;
  webServer.kill("SIGTERM");
  mockApi.close();
};
process.once("SIGINT", stopServers);
process.once("SIGTERM", stopServers);
webServer.once("exit", (code) => {
  if (stopping) return;
  stopServers();
  process.exitCode = code ?? 1;
});

const readyDeadline = Date.now() + 60_000;
let previewReady = false;
while (Date.now() < readyDeadline && !stopping) {
  try {
    const response = await fetch(previewUrl);
    if (response.ok) {
      previewReady = true;
      console.log("Lighthouse preview ready at 127.0.0.1:4174");
      break;
    }
  } catch {
    // Vite is still starting.
  }
  await new Promise((resolve) => setTimeout(resolve, 250));
}

if (!previewReady) {
  stopServers();
  throw new Error("Timed out waiting for the Lighthouse preview server.");
}

const failures = [];
const timestamp = new Date().toISOString().replaceAll(/[:.]/g, "-");
let chrome;
let checkBrowser;

async function verifyRoute(browser, route, profile) {
  const url = new URL(route.path, previewUrl).href;
  const context = await browser.newContext({
    viewport: profile.viewport,
    deviceScaleFactor: profile.deviceScaleFactor,
    isMobile: profile.isMobile,
  });
  const diagnostics = [];
  try {
    const page = await context.newPage();
    page.on("pageerror", (error) =>
      diagnostics.push(`pageerror: ${error.message}`),
    );
    page.on("console", (message) => {
      if (message.type() === "error")
        diagnostics.push(`console: ${message.text()}`);
    });
    page.on("requestfailed", (request) => {
      if (request.url().includes(`:${apiPort}/api/products`)) {
        diagnostics.push(
          `request failed: ${request.url()} (${request.failure()?.errorText})`,
        );
      }
    });
    page.on("response", (response) => {
      if (response.url().includes(`:${apiPort}/api/products`)) {
        diagnostics.push(`response: ${response.status()} ${response.url()}`);
      }
    });
    await page.goto(url, { waitUntil: "domcontentloaded" });
    const marker = page
      .locator(route.marker.selector)
      .filter({ hasText: route.marker.text })
      .first();
    await marker.waitFor({ state: "visible", timeout: 20_000 });
    const actualPath = new URL(page.url()).pathname;
    if (actualPath !== route.path) {
      throw new Error(`redirected to ${actualPath}`);
    }
  } catch (error) {
    const page = context.pages()[0];
    const bodyText = await page
      ?.locator("body")
      .innerText()
      .catch(() => "");
    const browserDetails = diagnostics?.join(" | ") || "none";
    throw new Error(
      `Lighthouse setup check failed for ${route.path} (${profile.name}): expected visible ${route.marker.selector} containing "${route.marker.text}" at ${url}; current URL is ${page?.url()}. ${error.message}; page text: ${bodyText?.replace(/\s+/g, " ").slice(0, 1200)}; browser diagnostics: ${browserDetails}`,
      { cause: error },
    );
  } finally {
    await context.close();
  }
}

try {
  checkBrowser = await playwrightChromium.launch({
    headless: true,
    args: ["--no-sandbox"],
  });
  for (const route of routes) {
    for (const profile of profiles) {
      await verifyRoute(checkBrowser, route, profile);
      console.log(`Verified ${route.path} (${profile.name})`);
    }
  }
  await checkBrowser.close();
  checkBrowser = undefined;

  chrome = await launch({
    chromeFlags: ["--headless=new", "--no-sandbox"],
  });
  await mkdir(reportDirectory, { recursive: true });

  for (const route of routes) {
    for (const profile of profiles) {
      const url = new URL(route.path, previewUrl).href;
      const measurements = [];
      for (let run = 1; run <= runs; run += 1) {
        console.log(`Auditing ${route.path} (${profile.name}, ${run}/${runs})`);
        const { lhr } = await lighthouse(url, {
          port: chrome.port,
          output: "json",
          logLevel: "error",
          onlyCategories: [
            "performance",
            "accessibility",
            "best-practices",
            "seo",
          ],
          formFactor: profile.formFactor,
          screenEmulation: profile.screenEmulation,
        });

        const routeName =
          route.path.replaceAll(/[^a-z0-9]+/gi, "_").replace(/^_|_$/g, "") ||
          "home";
        const reportPath = `${reportDirectory}/${routeName}-${profile.name}-${timestamp}-${run}.json`;
        await writeFile(reportPath, JSON.stringify(lhr, null, 2));

        const categoryScores = Object.fromEntries(
          Object.entries(config.assertions)
            .filter(([key]) => lhr.categories[key])
            .map(([key]) => [key, lhr.categories[key].score ?? 0]),
        );
        const lcp = lhr.audits["largest-contentful-paint"]?.numericValue;
        const observedLcp =
          lhr.audits.metrics?.details?.items?.[0]
            ?.observedLargestContentfulPaint;
        const cls = lhr.audits["cumulative-layout-shift"]?.numericValue;
        measurements.push({
          performance: categoryScores.performance,
          lcp,
          observedLcp,
          cls,
        });
        console.log(
          `  ${route.path} [${profile.name}] performance ${categoryScores.performance.toFixed(2)}, accessibility ${categoryScores.accessibility.toFixed(2)}, best practices ${categoryScores["best-practices"].toFixed(2)}, SEO ${categoryScores.seo.toFixed(2)}, simulated LCP ${typeof lcp === "number" ? `${Math.round(lcp)} ms` : "unavailable"}, observed LCP ${typeof observedLcp === "number" ? `${Math.round(observedLcp)} ms` : "unavailable"}, CLS ${typeof cls === "number" ? cls.toFixed(3) : "unavailable"}`,
        );

        for (const [id, assertion] of Object.entries(config.assertions)) {
          const category = lhr.categories[id];
          const value = category
            ? (category.score ?? 0)
            : lhr.audits[id]?.numericValue;
          const failed =
            typeof value !== "number" ||
            ("minimum" in assertion && value < assertion.minimum) ||
            ("maximum" in assertion && value > assertion.maximum);
          if (!failed) continue;

          const message = `${route.path} (${profile.name}): ${id} ${value ?? "unavailable"} did not meet ${JSON.stringify(assertion)}`;
          if (assertion.level === "error") failures.push(message);
          else console.warn(`  Warning: ${message}`);
        }
      }
      const median = (key) => {
        const values = measurements
          .map((measurement) => measurement[key])
          .filter((value) => typeof value === "number")
          .sort((left, right) => left - right);
        if (values.length === 0) return undefined;
        const middle = Math.floor(values.length / 2);
        return values.length % 2 === 0
          ? (values[middle - 1] + values[middle]) / 2
          : values[middle];
      };
      const formatMedian = (value, digits = 0) =>
        typeof value === "number" ? value.toFixed(digits) : "unavailable";
      console.log(
        `  Median ${route.path} [${profile.name}] performance ${formatMedian(median("performance"), 2)}, simulated LCP ${formatMedian(median("lcp"))} ms, observed LCP ${formatMedian(median("observedLcp"))} ms, CLS ${formatMedian(median("cls"), 3)}`,
      );
    }
  }
} finally {
  await checkBrowser?.close();
  await chrome?.kill();
  stopServers();
}

if (failures.length > 0) {
  console.error(`Lighthouse CI failed:\n- ${failures.join("\n- ")}`);
  process.exitCode = 1;
} else {
  console.log(`Lighthouse CI passed. Reports: ${reportDirectory}`);
}
