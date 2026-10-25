import { useState } from "react";
import { useDispatch, useStore } from "react-redux";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { fetchAreas, fetchProduct } from "../../api/marketplaceApi";
import type { Area, Product } from "../../api/marketplaceApi";
import {
  addToCart,
  resetCart,
  type AddToCartPayload,
} from "../../redux/cartReducer";
import type { RootState } from "../../redux/store";
import { showToast } from "../../lib/toastStore";
import { isValidSeating } from "../../lib/cinemaSeats";
import { useTranslation } from "../../i18n";
import type { ProductViewData } from "../../pages/Product/ProductPageView";
import {
  buildCartProduct,
  classifyCartAdd,
  remainingSizeStock,
  remainingStock,
} from "../../pages/Product/useProductCartActions";
import { canonicalShoeSize } from "../../lib/shoeSizes";
import {
  findFoodAreaId,
  resolveProductAreaSlugs,
} from "../../pages/Product/useProductListingQueries";

type QuickAddItem = Product & {
  admissionKind?: string | null;
  eventStage?: string | null;
};

/** Whether a card can offer a one-tap add: stocked, and not a ticket. */
export function canQuickAdd(item: QuickAddItem) {
  return (
    Number(item.quantity) > 0 &&
    !item.eventStage &&
    item.admissionKind !== "CINEMA"
  );
}

/**
 * Adds a product to the cart straight from its card. Only a product that needs
 * a choice first (a size, seats) sends the buyer to its page. A clash with the
 * cart (another store or area, or a screening) is explained here instead, so a
 * tap on Add to cart never navigates unexpectedly.
 */
export function useCardAddToCart(
  item: QuickAddItem,
  shareToken?: string,
  {
    selectedSize,
    sizePickerEnabled = false,
  }: { selectedSize?: string; sizePickerEnabled?: boolean } = {},
) {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const store = useStore<RootState>();
  const [busy, setBusy] = useState(false);
  const [pendingProduct, setPendingProduct] = useState<AddToCartPayload | null>(
    null,
  );

  const productPath = `/product/${item.id}${shareToken ? `?store=${shareToken}` : ""}`;
  const needsChoice = Boolean(item.sizes?.length) && !sizePickerEnabled;

  const addFromCard = async () => {
    if (needsChoice) {
      navigate(productPath);
      return;
    }
    if (sizePickerEnabled && !selectedSize) {
      showToast(t("product.chooseSize"), "error");
      return;
    }
    setBusy(true);
    try {
      const productParams =
        shareToken && item.tenantSlug
          ? { tenantSlug: item.tenantSlug, shareToken }
          : {};
      const [data, areas] = await Promise.all([
        queryClient.fetchQuery({
          queryKey: ["product", String(item.id), productParams],
          queryFn: async () =>
            (await fetchProduct(item.id, productParams)) as ProductViewData,
          staleTime: 5_000,
        }),
        queryClient.fetchQuery<Area[]>({
          queryKey: ["areas"],
          queryFn: fetchAreas,
          staleTime: 5 * 60 * 1000,
        }),
      ]);
      const maxQty = data.quantity && data.quantity > 0 ? data.quantity : 0;
      const productAreaSlugs = resolveProductAreaSlugs(data, areas);
      // Fashion and sneakers always need a size, even when the merchant listed
      // none (fashion then offers the default apparel sizes on its page).
      const sizeIsRequired =
        productAreaSlugs.includes("fashion") ||
        productAreaSlugs.includes("sneakers");
      const inventorySize = selectedSize
        ? (canonicalShoeSize(selectedSize) ?? selectedSize)
        : undefined;
      if (
        (data.sizes?.length &&
          (!inventorySize ||
            !data.sizes.includes(
              inventorySize as (typeof data.sizes)[number],
            ))) ||
        (sizeIsRequired && !selectedSize) ||
        isValidSeating(data.cinemaScreening?.seating) ||
        !maxQty
      ) {
        navigate(productPath);
        return;
      }
      const foodAreaId = findFoodAreaId(areas);
      const product = buildCartProduct({
        data,
        productAreaSlugs,
        foodAreaId,
        quantity: 1,
        size: selectedSize,
        inventorySize,
        productStock: maxQty,
      });
      // Read the cart now, not when the button rendered: it may have changed
      // while the product was loading.
      const cartProducts = store.getState().cart.products;
      if (remainingStock(cartProducts, data.id, maxQty) <= 0) {
        showToast(t("product.allInCart", { stock: maxQty }), "info");
        return;
      }
      const sizeStock =
        inventorySize && data.sizeInventory
          ? data.sizeInventory[inventorySize]
          : undefined;
      if (
        typeof sizeStock === "number" &&
        inventorySize &&
        remainingSizeStock(cartProducts, data.id, inventorySize, sizeStock) <= 0
      ) {
        showToast(t("product.allInCart", { stock: sizeStock }), "info");
        return;
      }
      const outcome = classifyCartAdd(product, cartProducts, foodAreaId);
      if (outcome === "screeningConflict") {
        showToast(t("product.oneScreeningPerCheckout"), "info");
        return;
      }
      if (outcome === "otherStore") {
        setPendingProduct(product);
        return;
      }
      dispatch(addToCart(product));
      showToast(
        outcome === "foodReset"
          ? t("product.foodCartReset", { title: product.title })
          : t("product.addedToCart", {
              quantityPrefix: "",
              title: product.title,
            }),
        outcome === "foodReset" ? "info" : "success",
      );
    } catch {
      showToast(t("card.addFailed"), "error");
    } finally {
      setBusy(false);
    }
  };

  const startNewCart = () => {
    if (!pendingProduct) return;
    dispatch(resetCart());
    dispatch(addToCart(pendingProduct));
    showToast(
      t("product.addedToCart", {
        quantityPrefix: "",
        title: pendingProduct.title,
      }),
      "success",
    );
    setPendingProduct(null);
  };

  return {
    addFromCard,
    busy,
    needsChoice,
    hasPendingProduct: pendingProduct !== null,
    startNewCart,
    dismissNewCart: () => setPendingProduct(null),
  };
}
