import React from "react";

type ProductSizeSelectProps = {
  sizes: readonly string[];
  value: string;
  onChange: (size: string) => void;
};

// Fashion listings: the shopper picks one of the merchant's sizes before the
// product can be added to the cart.
export default function ProductSizeSelect({
  sizes,
  value,
  onChange,
}: ProductSizeSelectProps) {
  if (sizes.length === 0) return null;
  return (
    <label className="productSizeSelector">
      <span>Size</span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        required
      >
        <option value="">Choose a size</option>
        {sizes.map((size) => (
          <option key={size} value={size}>
            {size}
          </option>
        ))}
      </select>
    </label>
  );
}
