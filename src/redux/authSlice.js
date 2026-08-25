import { createSlice } from "@reduxjs/toolkit";

// Holds the logged-in apiwrhse account. The actual credential is an
// httpOnly `token` cookie the API sets on login/register — invisible to
// JS by design, so it's never stored here. `user` is just a display-state
// cache (persisted via redux-persist, see store.js, same as
// cradleaifront's AuthContext) so a page refresh doesn't lose "who's
// logged in" while the cookie itself does the actual authenticating on
// every request (withCredentials: true — see makeRequest.js). This is
// ONLY the storefront-account login — it has nothing to do with the
// tenant's ivanaservertenant payments API key, which is never stored
// here (see pages/AccountPayments).
const initialState = {
  user: null, // { id, username, email, createdAt } — whatever /api/auth/* returns
};

export const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    setCredentials: (state, action) => {
      const { user } = action.payload;
      state.user = user;
    },
    logout: (state) => {
      state.user = null;
    },
  },
});

export const { setCredentials, logout } = authSlice.actions;

export const selectIsAuthenticated = (state) => !!state.auth.user;
export const selectCurrentUser = (state) => state.auth.user;

export default authSlice.reducer;
