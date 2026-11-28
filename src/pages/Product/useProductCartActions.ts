import { useDispatch } from "react-redux";
import {
  addToCart,
  resetCart,
  type AddToCartPayload,
  type CartItem,
} from "../../redux/cartReducer";
import { showToast } from "../../lib/toastStore";
import type { ProductViewData } from "./ProductPageView";
import i18n, { useTranslation } from "../../i18n";
import { canonicalShoeSize } from "../../lib/shoeSizes";
import { discountedProductPrice } from "../../lib/productPricing";

type FoodCartItem = {
  areaIds?: Array<string | number>;
  areaSlugs?: string[];
};

type ProductCartActionsOptions = {
  data?: ProductViewData;
  productAreaSlugs: string[];
  foodAreaId: string | number | null;
  seatIds: string[];
  setSeatIds: (seatIds: string[]) => void;
  qty: number;
  setQty: (quantity: number) => void;
  maxQty: number;
  areaMetadataReady: boolean;
  cartProducts: CartItem[];
  setPendingCartProduct: (product: AddToCartPayload | null) => void;
  pendingCartProduct: AddToCartPayload | null;
  hasSeating: boolean;
};

function isFoodItem(item: FoodCartItem, foodAreaId: string | number | null) {
  return Boolean(
    item.areaSlugs?.some((slug) => slug.toLowerCase() === "food") ||
    (foodAreaId !== null &&
      item.areaIds?.some((areaId) => String(areaId) === String(foodAreaId))),
  );
}

type CartProductSource = {
  data: ProductViewData;
  productAreaSlugs: string[];
  foodAreaId: string | number | null;
  quantity: number;
  productStock?: number;
  size?: string;
  inventorySize?: string;
  seatIds?: string[];
};

export function buildCartProduct({
  data,
  productAreaSlugs,
  foodAreaId,
  quantity,
  size,
  inventorySize,
  productStock,
  seatIds,
}: CartProductSource): AddToCartPayload {
  const sizeStock =
    inventorySize && data.sizeInventory
      ? data.sizeInventory[inventorySize]
      : undefined;
  return {
    id: data.id,
    title: data.title,
    ...(size ? { size } : {}),
    ...(typeof sizeStock === "number" ? { sizeStock } : {}),
    ...(typeof productStock === "number" ? { productStock } : {}),
    desc: data.description ?? undefined,
    price:
      discountedProductPrice(data.price, data.discountPercent) ??
      Number(data.price),
    img: data.img,
    admissionKind: data.admissionKind,
    cinema: data.cinemaScreening ?? undefined,
    eventStage: data.eventStage,
    isConsignment: data.isConsignment === true,
    supplierWallet:
      typeof data.supplierWallet === "string" ? data.supplierWallet : null,
    tenantSlug: data.tenantSlug,
    areaIds: data.categories?.length
      ? data.categories
          .map((category) => category.areaId)
          .filter((areaId): areaId is string | number => Boolean(areaId))
      : ["unassigned"],
    areaSlugs: [...new Set(productAreaSlugs)],
    foodAreaId,
    ...(seatIds ? { seatIds } : {}),
    quantity,
    acceptedPaymentMethods: data.acceptedPaymentMethods,
  };
}

/**
 * How many more of a product can go in the cart: its stock less what is
 * already there, across sizes (stock is per product). Repeated adds stop at
 * stock instead of overshooting and failing at payment.
 */
export function remainingStock(
  cartProducts: CartItem[],
  id: string | number,
  stock: number,
) {
  const inCart = cartProducts
    .filter((item) => String(item.id) === String(id))
    .reduce((total, item) => total + item.quantity, 0);
  return Math.max(0, stock - inCart);
}

export function remainingSizeStock(
  cartProducts: CartItem[],
  id: string | number,
  size: string,
  stock: number,
) {
  const canonicalSize = canonicalShoeSize(size) ?? size;
  const inCart = cartProducts
    .filter(
      (item) =>
        String(item.id) === String(id) &&
        (canonicalShoeSize(item.size ?? "") ?? item.size) === canonicalSize,
    )
    .reduce((total, item) => total + item.quantity, 0);
  return Math.max(0, stock - inCart);
}

/** What the cart rules say should happen when `product` is added. */
export function classifyCartAdd(
  product: AddToCartPayload,
  cartProducts: CartItem[],
  foodAreaId: string | number | null,
) {
  const screeningConflict = cartProducts.some(
    (item) =>
      (item.admissionKind === "CINEMA" || product.admissionKind === "CINEMA") &&
      String(item.id) !== String(product.id) &&
      !isFoodItem(item, foodAreaId) &&
      !isFoodItem(product, foodAreaId),
  );
  if (screeningConflict) return "screeningConflict" as const;
  const foodAreaConflict = cartProducts.some(
    (item) => isFoodItem(item, foodAreaId) !== isFoodItem(product, foodAreaId),
  );
  if (foodAreaConflict) return "foodReset" as const;
  const belongsToAnotherStore =
    cartProducts.length > 0 &&
    cartProducts.some((item) => item.tenantSlug !== product.tenantSlug);
  return belongsToAnotherStore ? ("otherStore" as const) : ("add" as const);
}

export function useProductCartActions({
  data,
  productAreaSlugs,
  foodAreaId,
  seatIds,
  setSeatIds,
  qty,
  setQty,
  maxQty,
  areaMetadataReady,
  cartProducts,
  setPendingCartProduct,
  pendingCartProduct,
  hasSeating,
}: ProductCartActionsOptions) {
  const dispatch = useDispatch();
  const { t } = useTranslation();

  const addProductToCart = (
    product: AddToCartPayload,
    resetForFood = false,
  ) => {
    dispatch(addToCart(product));
    showToast(
      resetForFood
        ? t("product.foodCartReset", { title: product.title })
        : t("product.addedToCart", {
            quantityPrefix:
              product.quantity && product.quantity > 1
                ? `${product.quantity} × `
                : "",
            title: product.title,
          }),
      resetForFood ? "info" : "success",
    );
    setQty(1);
    setSeatIds([]);
  };

  const handleAddToCart = (size?: string, inventorySize = size) => {
    if (!areaMetadataReady) {
      showToast(t("product.areaDetailsLoading"), "error");
      return;
    }
    if (!data) return;
    if (hasSeating && seatIds.length === 0) {
      showToast(t("product.pickSeatsFirst"), "info");
      return;
    }
    const sizeIsRequired =
      Boolean(data.sizes?.length) ||
      productAreaSlugs.includes("fashion") ||
      productAreaSlugs.includes("sneakers");
    if (sizeIsRequired && !size) {
      showToast(
        t(
          productAreaSlugs.includes("sneakers")
            ? "product.chooseShoeSize"
            : "product.chooseSize",
        ),
        "error",
      );
      return;
    }
    if (
      data.sizes?.length &&
      !data.sizes.includes(inventorySize as (typeof data.sizes)[number])
    ) {
      showToast(
        i18n.t("ui.useProductCartActions.chooseAnAvailableSizeFirst"),
        "info",
      );
      return;
    }

    const totalRoom = hasSeating
      ? Infinity
      : remainingStock(cartProducts, data.id, maxQty);
    const sizeStock =
      inventorySize && data.sizeInventory
        ? data.sizeInventory[inventorySize]
        : undefined;
    const sizeRoom =
      typeof sizeStock === "number" && inventorySize
        ? remainingSizeStock(cartProducts, data.id, inventorySize, sizeStock)
        : Infinity;
    const room = Math.min(totalRoom, sizeRoom);
    if (room <= 0) {
      showToast(t("product.allInCart", { stock: maxQty }), "info");
      return;
    }

    const product = buildCartProduct({
      data,
      productAreaSlugs,
      foodAreaId,
      inventorySize,
      size,
      productStock: Number.isFinite(maxQty) ? maxQty : undefined,
      quantity: hasSeating ? seatIds.length : Math.min(qty, room),
      ...(hasSeating ? { seatIds } : {}),
    });

    const outcome = classifyCartAdd(product, cartProducts, foodAreaId);
    if (outcome === "screeningConflict") {
      showToast(t("product.oneScreeningPerCheckout"), "info");
    } else if (outcome === "foodReset") {
      addProductToCart(product, true);
    } else if (outcome === "otherStore") {
      setPendingCartProduct(product);
    } else {
      addProductToCart(product);
    }
  };

  const handleStartNewCart = () => {
    if (!pendingCartProduct) return;
    dispatch(resetCart());
    addProductToCart(pendingCartProduct);
    setPendingCartProduct(null);
  };

  return { handleAddToCart, handleStartNewCart };
}
