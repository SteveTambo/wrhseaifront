import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { fetchProduct, fetchStore } from "../../api/marketplaceApi";
import { formatUsdc } from "../../lib/money";
import { detectCountry } from "../../lib/detectCountry";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import { EmbedProductSkeleton } from "./EmbedSkeleton";
import "./EmbedPage.scss";

export default function EmbedProductPage() {
  const { t } = useTranslation();
  const { id = "" } = useParams<{ id: string }>();
  const [buyerCountry, setBuyerCountry] = useState<string>();

  useEffect(() => {
    let active = true;
    void detectCountry().then((country) => {
      if (active) setBuyerCountry(country.toUpperCase());
    });
    return () => {
      active = false;
    };
  }, []);

  const productQuery = useQuery({
    queryKey: ["embed-product", id],
    queryFn: () => fetchProduct(id),
    enabled: Boolean(id),
    retry: false,
  });
  const product = productQuery.data;
  const storeQuery = useQuery({
    queryKey: ["embed-product-store", product?.tenantSlug, buyerCountry],
    queryFn: () => fetchStore(product!.tenantSlug!, { buyerCountry }),
    enabled: Boolean(product?.tenantSlug && buyerCountry),
    retry: false,
  });

  if (productQuery.isPending || (product && storeQuery.isPending)) {
    return <EmbedProductSkeleton label={t("merchant.embeds.loadingProduct")} />;
  }
  if (
    productQuery.isError ||
    !product ||
    storeQuery.isError ||
    !storeQuery.data
  ) {
    return (
      <section className="wrhseEmbed">
        <p role="alert">{t("merchant.embeds.productUnavailable")}</p>
      </section>
    );
  }

  return (
    <article
      className="wrhseEmbed wrhseEmbedProductDetail"
      aria-label={t("merchant.embeds.productEmbed")}
    >
      {product.img && <img src={product.img} alt="" />}
      <div className="wrhseEmbedProductDetails">
        <p className="wrhseEmbedEyebrow">{storeQuery.data.name}</p>
        <h1>{product.title}</h1>
        <p className="wrhseEmbedPrice">{formatUsdc(product.price)} USDC</p>
        {product.description && (
          <p className="wrhseEmbedDescription">{product.description}</p>
        )}
        <a
          className="wrhseEmbedPrimary"
          href={`/product/${encodeURIComponent(String(product.id))}`}
          target="_top"
        >
          {t("merchant.embeds.continueOnWrhse")}
        </a>
        <p className="wrhseEmbedNote">
          {t("merchant.embeds.checkoutOpensWrhse")}
        </p>
      </div>
    </article>
  );
}
