import type { CartItem } from "./cartReducer";

/**
 * Stock caps for cart lines. cartReducer is the single choke point: no matter
 * which screen adds or steps a line, a quantity never exceeds what the line
 * recorded as available. A line with no recorded stock (undefined) is left
 * alone, and a line is never pushed below 1 (removal is explicit).
 */
const isStock = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value) && value > 0;

/** Seated lines count their seats; they are not stepped by quantity. */
const isCountable = (item: Pick<CartItem, "seatIds">) => !item.seatIds;

/**
 * Trims quantities so every line fits its size stock and every product's lines
 * together fit its aggregate stock. `changed` (the line just added to or stepped)
 * gives way first, so other lines the buyer already settled stay as they are.
 */
export function clampToStock(
  products: CartItem[],
  changed?: Pick<CartItem, "id" | "size">,
) {
  for (const item of products) {
    if (isCountable(item) && isStock(item.sizeStock)) {
      item.quantity = Math.max(1, Math.min(item.quantity, item.sizeStock));
    }
  }
  const ids = new Set(products.map((item) => String(item.id)));
  for (const id of ids) {
    const lines = products.filter(
      (item) => String(item.id) === id && isCountable(item),
    );
    const stocks = lines.map((line) => line.productStock).filter(isStock);
    if (!stocks.length) continue;
    const cap = Math.min(...stocks);
    let excess = lines.reduce((sum, line) => sum + line.quantity, 0) - cap;
    if (excess <= 0) continue;
    // Trim the changed line first.
    const ordered = [...lines].reverse();
    if (changed) {
      ordered.sort(
        (a, b) =>
          Number(
            b.size === changed.size && String(b.id) === String(changed.id),
          ) -
          Number(
            a.size === changed.size && String(a.id) === String(changed.id),
          ),
      );
    }
    for (const line of ordered) {
      if (excess <= 0) break;
      const cut = Math.min(excess, line.quantity - 1);
      line.quantity -= cut;
      excess -= cut;
    }
  }
  return products;
}

/** Clamps a cart that arrives from storage or a handoff link. */
export function normalizeCartItems(products: CartItem[]) {
  return clampToStock(products.map((item) => ({ ...item })));
}
