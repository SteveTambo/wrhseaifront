import { useEffect, useState } from "react";
import { parseProducts, type Product } from "../../api/marketplaceApi";
import Card from "../../components/Card/Card";
import ProductPrice from "../../components/ProductPrice/ProductPrice";
import { useTranslation } from "../../i18n";
import "./DiscountPreview.scss";

export default function DiscountPreview() {
  const { t } = useTranslation();
  const [product, setProduct] = useState<Product | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/mock/wishlist/discount-preview")
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not load the discount demo.");
        const body: unknown = await response.json();
        const data =
          typeof body === "object" && body !== null && "data" in body
            ? body.data
            : null;
        const [parsed] = parseProducts([data]);
        if (!parsed) throw new Error("The discount demo product is invalid.");
        if (active) setProduct(parsed);
      })
      .catch((cause: unknown) => {
        if (active)
          setError(
            cause instanceof Error
              ? cause.message
              : "Could not load the discount demo.",
          );
      });
    return () => {
      active = false;
    };
  }, []);

  if (error) return <p className="discountPreview__error">{error}</p>;
  if (!product) return <p className="discountPreview__loading">Loading…</p>;

  return (
    <main className="discountPreview">
      <header className="discountPreview__intro">
        <p>MERCHANT PREVIEW</p>
        <h1>Discounts, across the marketplace.</h1>
        <span>
          Set a percentage in your product form. Shoppers see the saving on
          cards and the product page, and checkout uses the same sale price.
        </span>
      </header>
      <div className="discountPreview__grid">
        <section>
          <div className="discountPreview__sectionHeading">
            <p>01 / HOME</p>
            <h2>Homepage product card</h2>
          </div>
          <div className="discountPreview__card">
            <Card item={product} />
          </div>
        </section>
        <section>
          <div className="discountPreview__sectionHeading">
            <p>02 / AREA</p>
            <h2>Area product card</h2>
          </div>
          <div className="discountPreview__card">
            <Card item={product} storeName="Nia Studio" quickAdd />
          </div>
        </section>
        <section className="discountPreview__single">
          <div className="discountPreview__sectionHeading">
            <p>03 / PRODUCT</p>
            <h2>Single product page</h2>
          </div>
          <div className="discountPreview__product">
            <img src={product.img || ""} alt="" />
            <div className="discountPreview__productDetails">
              <span>NIA STUDIO</span>
              <h3>{product.title}</h3>
              <div className="discountPreview__price">
                <ProductPrice
                  price={product.price}
                  discountPercent={product.discountPercent}
                  prefix="$"
                  suffix=" USDC"
                  discountLabel={t("product.percentOff", {
                    percent: product.discountPercent,
                  })}
                />
              </div>
              <p>{product.description}</p>
              <button type="button" disabled>
                Add to cart
              </button>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
