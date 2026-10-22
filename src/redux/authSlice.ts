import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

// The logged-in storefront account, for display only. Authentication is
// the httpOnly cookie, which JS can't read. Persisted (store.js) so a
// refresh keeps showing who's logged in. Unrelated to the tenant payments
// key.
export interface AuthUser {
  id: string | number;
  username: string;
  email: string;
  createdAt?: string;
  rewardPoints?: number;
  isAdmin?: boolean;
}

export interface AuthState {
  user: AuthUser | null;
}

const initialState: AuthState = {
  user: null, // whatever /api/auth/* returns
};

export const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    setCredentials: (state, action: PayloadAction<{ user: AuthUser }>) => {
      const { user } = action.payload;
      state.user = user;
    },
    refreshCredentials: (
      state,
      action: PayloadAction<{
        user: AuthUser;
        expectedUserId: string | number;
      }>,
    ) => {
      const { user, expectedUserId } = action.payload;
      if (
        state.user &&
        String(state.user.id) === String(expectedUserId) &&
        String(user.id) === String(expectedUserId)
      ) {
        state.user = user;
      }
    },
    logout: (state) => {
      state.user = null;
    },
  },
});

export const { setCredentials, refreshCredentials, logout } = authSlice.actions;

export const selectIsAuthenticated = (state: { auth: AuthState }) =>
  !!state.auth.user;
export const selectCurrentUser = (state: { auth: AuthState }) =>
  state.auth.user;

export default authSlice.reducer;
