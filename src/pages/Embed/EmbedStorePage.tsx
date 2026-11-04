import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { fetchProducts, fetchStore } from "../../api/marketplaceApi";
import { formatUsdc } from "../../lib/money";
import { detectCountry } from "../../lib/detectCountry";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import { EmbedStoreSkeleton } from "./EmbedSkeleton";
import "./EmbedPage.scss";

export default function EmbedStorePage() {
  const { t } = useTranslation();
  const { tenantSlug = "" } = useParams<{ tenantSlug: string }>();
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

  const storeQuery = useQuery({
    queryKey: ["embed-store", tenantSlug, buyerCountry],
    queryFn: () => fetchStore(tenantSlug, { buyerCountry }),
    enabled: Boolean(tenantSlug && buyerCountry),
    retry: false,
  });
  const productsQuery = useQuery({
    queryKey: ["embed-products", tenantSlug, buyerCountry],
    queryFn: () =>
      fetchProducts({
        tenantSlug,
        buyerCountry,
        sort: "title:asc",
        pageSize: 24,
      }),
    enabled: Boolean(tenantSlug && buyerCountry && storeQuery.data),
    retry: false,
  });

  const store = storeQuery.data;
  return (
    <section
      className="wrhseEmbed"
      aria-label={t("merchant.embeds.storeEmbed")}
    >
      {storeQuery.isPending ? (
        <EmbedStoreSkeleton label={t("merchant.embeds.loadingStore")} />
      ) : storeQuery.isError || !store ? (
        <p role="alert">{t("merchant.embeds.storeUnavailable")}</p>
      ) : (
        <>
          <header className="wrhseEmbedStoreHeader">
            {store.logoUrl && (
              <img src={store.logoUrl} alt="" width="56" height="56" />
            )}
            <div>
              <h1>{store.name}</h1>
              {store.description && <p>{store.description}</p>}
            </div>
            <a
              href={`/store/${encodeURIComponent(store.tenantSlug)}`}
              target="_top"
            >
              {t("merchant.embeds.visitStore")}
            </a>
          </header>
          {productsQuery.isError ? (
            <p role="alert">{t("merchant.embeds.productsUnavailable")}</p>
          ) : productsQuery.isPending ? (
            <EmbedStoreSkeleton
              label={t("merchant.embeds.loadingProducts")}
              showHeader={false}
            />
          ) : productsQuery.data.length === 0 ? (
            <p>{t("merchant.embeds.noProducts")}</p>
          ) : (
            <div className="wrhseEmbedProducts">
              {productsQuery.data.map((product) => (
                <article className="wrhseEmbedProduct" key={product.id}>
                  {product.img && (
                    <img src={product.img} alt="" loading="lazy" />
                  )}
                  <h2>{product.title}</h2>
                  <p>{formatUsdc(product.price)} USDC</p>
                  <a
                    href={`/product/${encodeURIComponent(String(product.id))}`}
                    target="_top"
                  >
                    {t("merchant.embeds.viewOnWrhse")}
                  </a>
                </article>
              ))}
            </div>
          )}
          <footer className="wrhseEmbedFooter">
            <span>{t("merchant.embeds.poweredBy")}</span>
            <a href="https://www.wrhse.top" target="_top">
              WRHSE
            </a>
          </footer>
        </>
      )}
    </section>
  );
}
