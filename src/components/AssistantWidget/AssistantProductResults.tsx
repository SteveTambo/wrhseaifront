import { Link } from "react-router-dom";
import { useTranslation } from "../../i18n";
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
  const { t } = useTranslation();
  if (products.length === 0) return null;
  return (
    <ul className="assistantProductLinks">
      {products.map((product) => (
        <li key={product.id}>
          <Link to={`/product/${product.id}`} onClick={onSelect}>
            {product.title || t("ui.assistantProductResults.untitledProduct")}
            {product.price != null && ` · $${formatUsdc(product.price)}`}
          </Link>
        </li>
      ))}
    </ul>
  );
}
