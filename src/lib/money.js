// Every price the buyer sees goes through here.
//
// Prices arrive from the API as strings off a Postgres DECIMAL(12,2)
// ("4.97"), and the moment anything does arithmetic on one it becomes a
// float — which is how a product listed at 4.97 ended up rendering as
// "$USDC8.969999999999999" on the card, because 4.97 + 4 is not 8.97 in
// binary floating point.
//
// Rounding to cents rather than to whole numbers is deliberate: the
// displayed figure has to be the figure actually charged, and a 4.97 item
// shown as "$5" is a different price from the one the wallet approves.
// Trailing ".00" is dropped instead, so a whole price reads as a whole
// number ("25", not "25.00") and a fractional one keeps its cents.
/**
 * @param {number|string|null|undefined} value
 * @returns {string}
 */
export function formatUsdc(value) {
  // Checked before Number(), not after: Number(null), Number("") and
  // Number("   ") are all 0, which is finite, so a product whose price was
  // never set would otherwise render as "$USDC0" — advertising it as free
  // rather than as missing. Price is nullable on Product, so this is
  // reachable, and a whitespace-only value is what a trimmed-to-nothing
  // form field leaves behind.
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
