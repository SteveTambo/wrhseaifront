// Search-result descriptions for products and stores. Shared by the pages
// (useDocumentMeta) and scripts/prerender.mjs, so the HTML crawlers fetch
// and the page after JavaScript runs say the same thing.

// Google cuts snippets off around 155 characters.
const MAX_LENGTH = 155;

/**
 * Ends merchant text with a full stop so the next sentence reads on.
 * @param {string | null | undefined} text
 */
export function sentence(text) {
  const t = String(text || "").trim();
  return t && !/[.!?…]$/.test(t) ? `${t}.` : t;
}

/**
 * Joins the parts with spaces, collapses whitespace and trims to a word.
 * @param {Array<string | null | undefined | false>} parts
 */
export function summarize(parts, max = MAX_LENGTH) {
  const text = parts
    .map((part) =>
      String(part || "")
        .replace(/\s+/g, " ")
        .trim(),
    )
    .filter(Boolean)
    .join(" ");
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const word = cut.slice(0, cut.lastIndexOf(" ")) || cut;
  return `${word.replace(/[\s.,;:–—-]+$/, "")}…`;
}

/**
 * @param {{ title?: string, price?: string | number | null, storeName?: string | null, description?: string | null }} product
 */
export function productDescription({ title, price, storeName, description }) {
  if (!title) return undefined;
  const amount = price != null && price !== "" ? Number(price) : null;
  return summarize([
    `${title}${amount != null && !Number.isNaN(amount) ? ` for ${amount} USDC` : ""}${storeName ? ` from ${storeName}` : ""} on WRHSE.`,
    sentence(description),
    "Pay from your own wallet.",
  ]);
}

/**
 * @param {{ name?: string, description?: string | null, city?: string | null, country?: string | null, areaName?: string | null }} store
 */
export function storeDescription({
  name,
  description,
  city,
  country,
  areaName,
}) {
  if (!name) return undefined;
  const place = [city, country].filter(Boolean).join(", ");
  return summarize([
    sentence(description),
    `Shop ${name}${place ? ` from ${place}` : ""}${areaName ? ` in ${areaName}` : ""} on WRHSE and pay in USDC from your own wallet.`,
  ]);
}
