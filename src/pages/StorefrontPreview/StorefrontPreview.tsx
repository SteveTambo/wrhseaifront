import { useEffect, useState } from "react";
import {
  parseProducts,
  storeSchema,
  type Product,
} from "../../api/marketplaceApi";
import Card from "../../components/Card/Card";
import StoreBanner from "../Store/StoreBanner";
import "./StorefrontPreview.scss";

type PreviewStore = {
  id: string | number;
  tenantSlug: string;
  name: string;
  description: string;
  logoUrl: string | null;
  bannerUrl: string | null;
  locationCity: string | null;
  locationCountry: string | null;
  isPublic: boolean;
  status: string;
};

export default function StorefrontPreview() {
  const [store, setStore] = useState<PreviewStore | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/mock/wishlist/storefront-preview")
      .then(async (response) => {
        if (!response.ok)
          throw new Error("Could not load the mock storefront.");
        const body: unknown = await response.json();
        const data =
          typeof body === "object" && body !== null && "data" in body
            ? body.data
            : null;
        if (typeof data !== "object" || data === null || !("store" in data))
          throw new Error("The mock storefront response is invalid.");
        const parsedStore = storeSchema.parse(data.store);
        const parsedProducts = parseProducts(
          "products" in data ? data.products : [],
        );
        if (active) {
          setStore({
            ...parsedStore,
            locationCity: parsedStore.locationCity ?? null,
            locationCountry: parsedStore.locationCountry ?? null,
            logoUrl: parsedStore.logoUrl ?? null,
            bannerUrl: parsedStore.bannerUrl ?? null,
            description: parsedStore.description ?? "",
            isPublic: parsedStore.isPublic ?? true,
            status: parsedStore.status ?? "APPROVED",
          });
          setProducts(parsedProducts);
        }
      })
      .catch((cause: unknown) => {
        if (active)
          setError(
            cause instanceof Error
              ? cause.message
              : "Could not load the mock storefront.",
          );
      });
    return () => {
      active = false;
    };
  }, []);

  if (error) return <p className="storefrontPreview__error">{error}</p>;
  if (!store) return <p className="storefrontPreview__loading">Loading…</p>;

  return (
    <div className="storePage storefrontPreview">
      <StoreBanner
        store={store}
        canReport={false}
        onMessage={() => {}}
        onReport={() => {}}
      />
      <section className="storefrontPreview__catalog">
        <div className="storefrontPreview__heading">
          <span>THE STUDIO EDIT</span>
          <h2>Considered pieces, made to keep.</h2>
          <p>Three sample listings from the local mock API.</p>
        </div>
        <div className="storefrontPreview__products">
          {products.map((product) => (
            <Card
              key={product.id}
              item={product}
              storeName={store.name}
              quickAdd
            />
          ))}
        </div>
      </section>
    </div>
  );
}
