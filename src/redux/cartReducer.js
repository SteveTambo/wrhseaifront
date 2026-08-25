import { createSlice } from "@reduxjs/toolkit";

const initialState = {
  products: [],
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
        isConsignment = false,
        supplierWallet = null,
      } = action.payload;

      const existing = state.products.find((item) => item.id === id);
      if (existing) {
        // Already in cart — enforce max quantity of 1, ignore the add
        existing.quantity = 1;
        // Refresh consignment fields too, in case the product record
        // changed since it was first added.
        existing.isConsignment = isConsignment;
        existing.supplierWallet = supplierWallet;
      } else {
        state.products.push({
          id,
          title,
          desc,
          img,
          price,
          isConsignment,
          supplierWallet,
          quantity: 1,
        });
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

export const { addToCart, removeItem, resetCart } = cartSlice.actions;

export default cartSlice.reducer;
