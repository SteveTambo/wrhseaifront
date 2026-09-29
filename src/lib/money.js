// Formats every price shown to buyers. API prices are DECIMAL strings, and
// arithmetic turns them into floats (4.97 + 4 = 8.969999...). Round to cents
// so the shown price is the charged price, and drop a trailing ".00".
/**
 * @param {number|string|null|undefined} value
 * @returns {string}
 */
export function formatUsdc(value) {
  // Check before Number(): null, "" and whitespace all become 0, which would
  // show an unpriced product as free.
  if (value === null || value === undefined) return "—";
  if (typeof value === "string" && value.trim() === "") return "—";

  const n = Number(value);
  if (!Number.isFinite(n)) return "—";

  const fixed = n.toFixed(2);
  return fixed.endsWith(".00") ? fixed.slice(0, -3) : fixed;
}

/**
 * @param {number|string|null|undefined} value
 * @returns {string}
 */
export function formatHbx(value) {
  if (value === null || value === undefined || value === "") return "—";
  const n = Number(value);
  return Number.isFinite(n) ? n.toFixed(6) : "—";
}
