import { useEffect, useState } from "react";
import i18n from "../../i18n";
import "../../i18n/lazy";
import { useParams } from "react-router-dom";
import { fetchMyProducts } from "../../api/storeApi";
import { screeningInput } from "../../lib/cinema";
import type { CinemaDetails, CinemaForm } from "../../lib/cinema";
import type { MerchantProduct } from "../../api/storeCatalogSchemas";
import type { ProductDraft } from "./useProductDraft";
import { emptyProductForm } from "./useProductDraft";
import { productDraftFromListing } from "./productFormData";

interface ProductFormListingOptions {
  tenantSlug?: string;
  isEditMode: boolean;
  dispatchForm: (action: { type: "replace"; form: ProductDraft }) => void;
  setCinemaForm: (form: CinemaForm) => void;
  setImages: (images: string[]) => void;
  setError: (message: string) => void;
}

export default function useProductFormListing({
  tenantSlug,
  isEditMode,
  dispatchForm,
  setCinemaForm,
  setImages,
  setError,
}: ProductFormListingOptions) {
  const { id } = useParams();
  const [wasEventListing, setWasEventListing] = useState(false);
  const [isLoadingProduct, setIsLoadingProduct] = useState(isEditMode);
  const [loadedProductId, setLoadedProductId] = useState<string | null>(null);
  const [loadedQuantity, setLoadedQuantity] = useState<number | null>(null);
  const [loadedAreaId, setLoadedAreaId] = useState<string | number | null>(
    null,
  );
  const [productLoadError, setProductLoadError] = useState("");
  const [loadAttempt, setLoadAttempt] = useState(0);

  useEffect(() => {
    const clearProduct = () => {
      setIsLoadingProduct(false);
      setLoadedProductId(null);
      setLoadedQuantity(null);
      setLoadedAreaId(null);
      setProductLoadError("");
      dispatchForm({ type: "replace", form: emptyProductForm });
      setImages([]);
      setWasEventListing(false);
      setCinemaForm(screeningInput());
    };

    if (!isEditMode) {
      clearProduct();
      return;
    }
    let cancelled = false;
    setIsLoadingProduct(true);
    setLoadedProductId(null);
    setLoadedQuantity(null);
    setLoadedAreaId(null);
    setProductLoadError("");
    setError("");
    dispatchForm({ type: "replace", form: emptyProductForm });
    setImages([]);
    setWasEventListing(false);
    setCinemaForm(screeningInput());
    fetchMyProducts()
      .then((products) => {
        const product = products.find(
          (candidate) => String(candidate.id) === String(id),
        );
        if (!product)
          throw new Error(
            i18n.t("merchant.useProductFormListing.productNotFound"),
          );
        if (cancelled) return;
        if (product.tenantSlug !== tenantSlug) {
          throw new Error(
            i18n.t("merchant.useProductFormListing.youCanOnlyEditYour"),
          );
        }
        const typedProduct = product as MerchantProduct;
        dispatchForm({
          type: "replace",
          form: productDraftFromListing(typedProduct),
        });
        if (typedProduct.admissionKind === "CINEMA") {
          const screening = typedProduct.cinemaScreening as
            CinemaDetails | undefined;
          if (screening)
            setCinemaForm({
              ...screeningInput(screening),
              id: screening.id,
            });
        }
        setImages(
          [typedProduct.img, typedProduct.img2].filter(
            (image): image is string =>
              typeof image === "string" && image.length > 0,
          ),
        );
        setWasEventListing(Boolean(typedProduct.eventStage));
        setLoadedQuantity(typedProduct.quantity ?? null);
        const areaId = typedProduct.areaId;
        setLoadedAreaId(
          typeof areaId === "string" || typeof areaId === "number"
            ? areaId
            : null,
        );
        setLoadedProductId(String(id));
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          const response = (
            err as { response?: { data?: { message?: string } } }
          ).response;
          const message =
            (response ? response.data?.message : (err as Error)?.message) ||
            "Could not load this product.";
          setProductLoadError(message);
          setError(message);
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoadingProduct(false);
      });
    return () => {
      cancelled = true;
    };
  }, [
    id,
    isEditMode,
    tenantSlug,
    loadAttempt,
    dispatchForm,
    setCinemaForm,
    setImages,
    setError,
  ]);

  return {
    wasEventListing,
    setWasEventListing,
    isLoadingProduct,
    loadedProductId,
    loadedQuantity,
    loadedAreaId,
    productLoadError,
    retryProductLoad: () => setLoadAttempt((count) => count + 1),
  };
}
