// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import { createSlice } from "@reduxjs/toolkit";

const initialState = { address: null };

export const walletSlice = createSlice({
  name: "wallet",
  initialState,
  reducers: {
    setWalletAddress: (state, action) => {
      state.address = action.payload || null;
    },
    clearWalletAddress: (state) => {
      state.address = null;
    },
  },
});

export const { setWalletAddress, clearWalletAddress } = walletSlice.actions;
export const selectWalletAddress = (state) => state.wallet?.address || null;
export default walletSlice.reducer;
