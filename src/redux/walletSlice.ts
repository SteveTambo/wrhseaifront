import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

export interface WalletState {
  address: string | null;
}

const initialState: WalletState = { address: null };

export const walletSlice = createSlice({
  name: "wallet",
  initialState,
  reducers: {
    setWalletAddress: (
      state,
      action: PayloadAction<string | null | undefined>,
    ) => {
      state.address = action.payload || null;
    },
    clearWalletAddress: (state) => {
      state.address = null;
    },
  },
});

export const { setWalletAddress, clearWalletAddress } = walletSlice.actions;
export const selectWalletAddress = (state: { wallet?: WalletState }) =>
  state.wallet?.address || null;
export default walletSlice.reducer;
