import { useEffect, useRef } from "react";
import type { CartItem } from "../../redux/cartReducer";

/**
 * A payment quote is for the cart it priced: any change to lines or
 * quantities drops it, as the Solana flow does at its next fingerprint check.
 */
export default function useClearQuoteOnCartChange(
  products: CartItem[],
  clearQuote: () => void,
) {
  const clearRef = useRef(clearQuote);
  clearRef.current = clearQuote;
  const signature = products
    .map((product) => `${product.id}:${product.size ?? ""}:${product.quantity}`)
    .join("|");
  useEffect(() => {
    clearRef.current();
  }, [signature]);
}
