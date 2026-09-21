import { readCatalogGenerationStatus } from "./catalog-generation-status.mjs";

const status = readCatalogGenerationStatus();
const missing = ["sitemap", "prerender"].filter((name) => !status[name]);

if (missing.length) {
  console.error(
    `Catalog generation did not complete for: ${missing.join(", ")}. ` +
      "The deploy gate refuses to publish static-only SEO output.",
  );
  process.exit(1);
}

console.log(
  "Catalog generation verified: " +
    `${status.sitemap.stores} stores, ${status.sitemap.products} products, ` +
    `${status.prerender.routes} prerendered routes.`,
);
