// @ts-nocheck
import { createSlice } from "@reduxjs/toolkit";

/**
 * @typedef {Object} CartItem
 * @property {string|number} id
 * @property {string} title
 * @property {string} [desc]
 * @property {string} [img]
 * @property {number} price
 * @property {string|null} [eventStage]
 * @property {string|null} [admissionKind]
 * @property {Record<string, unknown>|null} [cinema]
 * @property {string[]} [seatIds] Reserved-seating screenings: the seats held for this item; quantity is their count.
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
      // Explicit fields so isConsignment and supplierWallet always have
      // defaults.
      const {
        id,
        title,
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
      const existing = state.products.find(
        (item) => String(item.id) === String(id),
      );
      if (existing && seatIds) {
        // Seats are chosen, not counted: the new pick replaces the old one.
        existing.seatIds = seatIds;
        existing.quantity = seatIds.length;
        existing.cinema = cinema;
      } else if (existing) {
        // Add to the existing quantity. Stock is enforced server-side at payment.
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
      } else {
        state.products.push({
          id,
          title,
          desc,
          img,
          price,
          ...(admissionKind === "CINEMA" ? { admissionKind, cinema } : {}),
          ...(seatIds ? { seatIds } : {}),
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
        state.products = state.products.filter(
          (item) => String(item.id) !== String(id),
        );
        return;
      }
      const existing = state.products.find(
        (item) => String(item.id) === String(id),
      );
      // A seated item's quantity is its seat count; change it by re-picking.
      if (existing && !existing.seatIds) existing.quantity = quantity;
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
        (item) => String(item.id) !== String(action.payload),
      );
    },
    resetCart: (state) => {
      state.products = [];
    },
    // A cart carried into a wallet's in-app browser (lib/cartHandoff.js).
    replaceCart: (state, action) => {
      state.products = action.payload;
    },
  },
});

export const {
  addToCart,
  updateQuantity,
  repriceCart,
  removeItem,
  resetCart,
  replaceCart,
} = cartSlice.actions;

export default cartSlice.reducer;
