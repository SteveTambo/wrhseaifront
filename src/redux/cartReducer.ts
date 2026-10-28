import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import { canonicalShoeSize } from "../lib/shoeSizes";
import { clampToStock, normalizeCartItems } from "./cartStock";

export interface CartItem {
  id: string | number;
  title: string;
  size?: string;
  desc?: string;
  img?: string;
  price: number;
  eventStage?: string | null;
  admissionKind?: string | null;
  cinema?: Record<string, unknown> | null;
  /** Reserved-seating screenings: the seats held for this item; quantity is their count. */
  seatIds?: string[];
  /** Available stock for this selected size when it was added. */
  sizeStock?: number;
  /** Aggregate product stock when the line was added. */
  productStock?: number;
  isConsignment: boolean;
  supplierWallet: string | null;
  quantity: number;
  acceptedPaymentMethods?: string[];
  tenantSlug: string | null;
  areaIds: (string | number)[];
  areaSlugs?: string[];
}

export interface CartState {
  products: CartItem[];
}

/** What addToCart accepts: the defaults below fill the optional fields. */
export type AddToCartPayload = Pick<CartItem, "id" | "title" | "price"> &
  Partial<Omit<CartItem, "id" | "title" | "price">> & {
    foodAreaId?: string | number | null;
  };

/** A line from the price quote (repriceCart). */
export interface QuotedItem {
  productId: string | number;
  unitPriceUsdc: number;
  title?: string;
  size?: string | null;
}

const sameVariant = (
  item: Pick<CartItem, "id" | "size">,
  id: string | number,
  size?: string | null,
) =>
  String(item.id) === String(id) &&
  (canonicalShoeSize(item.size ?? "") ?? item.size ?? null) ===
    (canonicalShoeSize(size ?? "") ?? size ?? null);

const variantKey = (id: string | number, size?: string | null) =>
  `${id}:${canonicalShoeSize(size ?? "") ?? size ?? ""}`;

const initialState: CartState = {
  products: [],
};

const isFoodItem = (
  item: Pick<CartItem, "areaIds" | "areaSlugs">,
  foodAreaId?: string | number | null,
) => {
  const areaSlugs = Array.isArray(item.areaSlugs) ? item.areaSlugs : [];
  const areaIds = Array.isArray(item.areaIds) ? item.areaIds : [];
  if (areaSlugs.some((slug) => String(slug).toLowerCase() === "food")) {
    return true;
  }
  return (
    foodAreaId != null &&
    areaIds.some((areaId) => String(areaId) === String(foodAreaId))
  );
};

export const isFoodCart = (items: CartItem[]) =>
  items.length > 0 && items.every((item) => isFoodItem(item));
export const isCinemaCart = (items: CartItem[]) =>
  items.length > 0 && items.every((item) => item.admissionKind === "CINEMA");

export const cartSlice = createSlice({
  name: "cart",
  initialState,
  reducers: {
    addToCart: (state, action: PayloadAction<AddToCartPayload>) => {
      // Explicit fields so isConsignment and supplierWallet always have
      // defaults.
      const {
        id,
        title,
        size,
        desc,
        img,
        price,
        admissionKind = null,
        cinema = null,
        seatIds,
        eventStage = null,
        isConsignment = false,
        supplierWallet = null,
        quantity = 1,
        acceptedPaymentMethods,
        tenantSlug = null,
        areaIds = [],
        areaSlugs = [],
        foodAreaId = null,
      } = action.payload;

      const safeAreaIds = Array.isArray(areaIds) ? areaIds : [];
      const safeAreaSlugs = Array.isArray(areaSlugs) ? areaSlugs : [];
      const incomingIsFood = isFoodItem(
        { areaIds: safeAreaIds, areaSlugs: safeAreaSlugs },
        foodAreaId,
      );
      const changesFoodArea = state.products.some(
        (item) => isFoodItem(item, foodAreaId) !== incomingIsFood,
      );
      if (changesFoodArea) state.products = [];

      if (
        state.products.some(
          (item) =>
            (item.admissionKind === "CINEMA" || admissionKind === "CINEMA") &&
            String(item.id) !== String(id),
        )
      )
        return;
      const existing = state.products.find((item) =>
        sameVariant(item, id, size),
      );
      if (existing && seatIds) {
        // Seats are chosen, not counted: the new pick replaces the old one.
        existing.seatIds = seatIds;
        existing.quantity = seatIds.length;
        existing.cinema = cinema;
      } else if (existing) {
        // Add to the existing quantity; clampToStock below caps it at stock.
        existing.quantity += quantity;
        // changed since it was first added.
        existing.isConsignment = isConsignment;
        existing.supplierWallet = supplierWallet;
        if (admissionKind === "CINEMA") {
          existing.admissionKind = admissionKind;
          existing.cinema = cinema;
        }
        existing.eventStage = eventStage;
        existing.tenantSlug = tenantSlug;
        existing.areaIds = safeAreaIds;
        if (safeAreaSlugs.length) existing.areaSlugs = safeAreaSlugs;
        if (Array.isArray(acceptedPaymentMethods)) {
          existing.acceptedPaymentMethods = acceptedPaymentMethods;
        }
        if (typeof action.payload.sizeStock === "number") {
          existing.sizeStock = action.payload.sizeStock;
        }
        if (typeof action.payload.productStock === "number") {
          // Stock is per product: every size line shares the fresh figure.
          for (const line of state.products) {
            if (String(line.id) === String(id)) {
              line.productStock = action.payload.productStock;
            }
          }
        }
      } else {
        state.products.push({
          id,
          title,
          ...(size ? { size } : {}),
          desc,
          img,
          price,
          ...(admissionKind === "CINEMA" ? { admissionKind, cinema } : {}),
          ...(seatIds ? { seatIds } : {}),
          ...(typeof action.payload.sizeStock === "number"
            ? { sizeStock: action.payload.sizeStock }
            : {}),
          ...(typeof action.payload.productStock === "number"
            ? { productStock: action.payload.productStock }
            : {}),
          eventStage,
          isConsignment,
          supplierWallet,
          quantity,
          ...(acceptedPaymentMethods ? { acceptedPaymentMethods } : {}),
          tenantSlug,
          areaIds: safeAreaIds,
          ...(safeAreaSlugs.length ? { areaSlugs: safeAreaSlugs } : {}),
        });
        if (typeof action.payload.productStock === "number") {
          for (const line of state.products) {
            if (String(line.id) === String(id)) {
              line.productStock = action.payload.productStock;
            }
          }
        }
      }
      clampToStock(state.products, { id, size });
    },
    updateQuantity: (
      state,
      action: PayloadAction<{
        id: string | number;
        quantity: number;
        size?: string | null;
      }>,
    ) => {
      const { id, quantity, size } = action.payload;
      if (quantity <= 0) {
        state.products = state.products.filter(
          (item) => !sameVariant(item, id, size),
        );
        return;
      }
      const existing = state.products.find((item) =>
        sameVariant(item, id, size),
      );
      // A seated item's quantity is its seat count; change it by re-picking.
      if (existing && !existing.seatIds) {
        existing.quantity = quantity;
        clampToStock(state.products, existing);
      }
    },
    repriceCart: (state, action: PayloadAction<QuotedItem[]>) => {
      const quoted = new Map(
        action.payload.map((item) => [
          variantKey(item.productId, item.size),
          item,
        ]),
      );
      for (const item of state.products) {
        const current = quoted.get(variantKey(item.id, item.size));
        if (!current) continue;
        item.price = current.unitPriceUsdc;
        if (current.title) item.title = current.title;
      }
    },
    removeItem: (
      state,
      action: PayloadAction<
        string | number | { id: string | number; size?: string | null }
      >,
    ) => {
      const target = action.payload;
      const id = typeof target === "object" ? target.id : target;
      const size = typeof target === "object" ? target.size : undefined;
      state.products = state.products.filter(
        (item) => !sameVariant(item, id, size),
      );
    },
    removeProduct: (state, action: PayloadAction<string | number>) => {
      state.products = state.products.filter(
        (item) => String(item.id) !== String(action.payload),
      );
    },
    resetCart: (state) => {
      state.products = [];
    },
    // A cart carried into a wallet's in-app browser (lib/cartHandoff.js).
    replaceCart: (state, action: PayloadAction<CartItem[]>) => {
      state.products = normalizeCartItems(action.payload);
    },
  },
});

export const {
  addToCart,
  updateQuantity,
  repriceCart,
  removeItem,
  removeProduct,
  resetCart,
  replaceCart,
} = cartSlice.actions;

export default cartSlice.reducer;
