import { Link } from "react-router-dom";
import { formatUsdc } from "../../lib/money";
import type { AssistantMessage } from "./assistantSupportSession";

interface AssistantProductResultsProps {
  products: NonNullable<AssistantMessage["products"]>;
  onSelect: () => void;
}

export default function AssistantProductResults({
  products,
  onSelect,
}: AssistantProductResultsProps) {
  if (products.length === 0) return null;
  return (
    <ul className="assistantProductLinks">
      {products.map((product) => (
        <li key={product.id}>
          <Link to={`/product/${product.id}`} onClick={onSelect}>
            {product.title || "Untitled product"}
            {product.price != null && ` · $${formatUsdc(product.price)}`}
          </Link>
        </li>
      ))}
    </ul>
  );
}
