// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import { createSlice } from "@reduxjs/toolkit";

/**
 * @typedef {Object} CartItem
 * @property {string|number} id
 * @property {string} title
 * @property {string} [desc]
 * @property {string} [img]
 * @property {number} price
 * @property {string|null} [eventStage]
 * @property {boolean} isConsignment
 * @property {string|null} supplierWallet
 * @property {number} quantity
 * @property {string[]} [acceptedPaymentMethods]
 * @property {string|null} tenantSlug
 * @property {(string|number)[]} areaIds
 * @property {string[]} [areaSlugs]
 */

/** @typedef {Object} CartState
 * @property {CartItem[]} products
 */

/** @type {CartState} */
const initialState = {
  products: [],
};

const isFoodItem = (item, foodAreaId) => {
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

export const cartSlice = createSlice({
  name: "cart",
  initialState,
  reducers: {
    addToCart: (state, action) => {
      // Explicit shape instead of a blind `...action.payload` spread — this
      // makes it obvious which fields the cart depends on, and guarantees
      // isConsignment/supplierWallet are always present (with safe
      // defaults) instead of silently becoming `undefined` if whatever
      // dispatched this action forgot to include them.
      const {
        id,
        title,
        desc,
        img,
        price,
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

      const existing = state.products.find((item) => item.id === id);
      if (existing) {
        // Already in cart — add to the existing quantity rather than
        // capping at 1. Real stock limits are enforced server-side at
        // payment time (see wrhseapi's decrementStock), not here.
        existing.quantity += quantity;
        // changed since it was first added.
        existing.isConsignment = isConsignment;
        existing.supplierWallet = supplierWallet;
        existing.eventStage = eventStage;
        existing.tenantSlug = tenantSlug;
        existing.areaIds = safeAreaIds;
        if (safeAreaSlugs.length) existing.areaSlugs = safeAreaSlugs;
        if (Array.isArray(acceptedPaymentMethods)) {
          existing.acceptedPaymentMethods = acceptedPaymentMethods;
        }
      } else {
        state.products.push({
          id,
          title,
          desc,
          img,
          price,
          eventStage,
          isConsignment,
          supplierWallet,
          quantity,
          ...(acceptedPaymentMethods ? { acceptedPaymentMethods } : {}),
          tenantSlug,
          areaIds: safeAreaIds,
          ...(safeAreaSlugs.length ? { areaSlugs: safeAreaSlugs } : {}),
        });
      }
    },
    updateQuantity: (state, action) => {
      const { id, quantity } = action.payload;
      if (quantity <= 0) {
        state.products = state.products.filter((item) => item.id !== id);
        return;
      }
      const existing = state.products.find((item) => item.id === id);
      if (existing) existing.quantity = quantity;
    },
    repriceCart: (state, action) => {
      const quoted = new Map(
        action.payload.map((item) => [String(item.productId), item]),
      );
      for (const item of state.products) {
        const current = quoted.get(String(item.id));
        if (!current) continue;
        item.price = current.unitPriceUsdc;
        if (current.title) item.title = current.title;
      }
    },
    removeItem: (state, action) => {
      state.products = state.products.filter(
        (item) => item.id !== action.payload,
      );
    },
    resetCart: (state) => {
      state.products = [];
    },
  },
});

export const { addToCart, updateQuantity, repriceCart, removeItem, resetCart } =
  cartSlice.actions;

export default cartSlice.reducer;
