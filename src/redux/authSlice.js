import { createSlice } from "@reduxjs/toolkit";

// Holds the logged-in apiwrhse account (users-permissions user) + JWT.
// Persisted via redux-persist (see store.js) so a page refresh doesn't
// log the user out mid-test. This is ONLY the storefront-account login —
// it has nothing to do with the tenant's ivanaservertenant payments API
// key, which is never stored here (see pages/AccountPayments).
const initialState = {
  user: null, // { id, username, email, ... } — whatever /api/auth/local returns
  jwt: null,
};

export const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    setCredentials: (state, action) => {
      const { user, jwt } = action.payload;
      state.user = user;
      state.jwt = jwt;
    },
    logout: (state) => {
      state.user = null;
      state.jwt = null;
    },
  },
});

export const { setCredentials, logout } = authSlice.actions;

export const selectIsAuthenticated = (state) => !!state.auth.jwt;
export const selectCurrentUser = (state) => state.auth.user;

export default authSlice.reducer;
