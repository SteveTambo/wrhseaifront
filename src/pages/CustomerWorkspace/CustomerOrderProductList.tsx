import { Link } from "react-router-dom";
import ArrowForwardOutlinedIcon from "@mui/icons-material/ArrowForwardOutlined";
import ImageOutlinedIcon from "@mui/icons-material/ImageOutlined";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import type { OrderDisplayProduct } from "./customerOrders.helpers";

export default function CustomerOrderProductList({
  products,
}: {
  products: OrderDisplayProduct[];
}) {
  const { t } = useTranslation();

  return (
    <div className="customerOrderProducts">
      {products.map((product) => {
        const thumbnail = product.image ? (
          <img src={product.image} alt="" loading="lazy" decoding="async" />
        ) : (
          <ImageOutlinedIcon aria-hidden="true" />
        );
        return (
          <div className="customerOrderProduct" key={product.key}>
            {product.href ? (
              <Link
                className="customerOrderProductImage"
                to={product.href}
                aria-label={`${product.title}: ${t(
                  "customerWorkspace.viewProduct",
                )}`}
              >
                {thumbnail}
              </Link>
            ) : (
              <div className="customerOrderProductImage" aria-hidden="true">
                {thumbnail}
              </div>
            )}
            <div className="customerOrderProductInfo">
              <div className="customerOrderProductHeading">
                <strong className="customerOrderProductName">
                  {product.title}
                </strong>
                {product.href && (
                  <Link className="customerOrderProductLink" to={product.href}>
                    {t("customerWorkspace.viewProduct")}
                    <ArrowForwardOutlinedIcon aria-hidden="true" />
                  </Link>
                )}
              </div>
              {product.size && (
                <span className="customerOrderProductSize">{product.size}</span>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
