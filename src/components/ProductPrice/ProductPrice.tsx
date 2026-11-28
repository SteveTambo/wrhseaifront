import { formatUsdc } from "../../lib/money";
import { discountedProductPrice } from "../../lib/productPricing";
import "./ProductPrice.scss";

export default function ProductPrice({
  price,
  discountPercent,
  prefix,
  suffix,
  discountLabel,
}: {
  price: number | string | null | undefined;
  discountPercent?: number | string | null;
  prefix: string;
  suffix?: string;
  discountLabel: string;
}) {
  const currentPrice = discountedProductPrice(price, discountPercent);
  const discount = Number(discountPercent ?? 0);
  const hasDiscount = currentPrice !== null && discount > 0;
  return (
    <span className="productPrice">
      {hasDiscount && (
        <del className="productPrice__regular">
          {prefix}
          {formatUsdc(price)}
          {suffix}
        </del>
      )}
      <span
        className={`productPrice__current${hasDiscount ? " productPrice__sale" : ""}`}
      >
        {prefix}
        {formatUsdc(hasDiscount ? currentPrice : price)}
        {suffix}
      </span>
      {hasDiscount && (
        <span className="productPrice__badge">{discountLabel}</span>
      )}
    </span>
  );
}
