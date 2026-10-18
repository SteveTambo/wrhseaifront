import { createSlice } from "@reduxjs/toolkit";

// The logged-in storefront account, for display only. Authentication is
// the httpOnly cookie, which JS can't read. Persisted (store.js) so a
// refresh keeps showing who's logged in. Unrelated to the tenant payments
// key.
/**
 * @typedef {Object} AuthUser
 * @property {string|number} id
 * @property {string} username
 * @property {string} email
 * @property {string} [createdAt]
 * @property {number} [rewardPoints]
 * @property {boolean} [isAdmin]
 */

/** @typedef {Object} AuthState
 * @property {AuthUser|null} user
 */

/** @type {AuthState} */
const initialState = {
  user: null, // whatever /api/auth/* returns
};

export const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    /**
     * @param {AuthState} state
     * @param {{payload: {user: AuthUser}}} action
     */
    setCredentials: (state, action) => {
      const { user } = action.payload;
      state.user = user;
    },
    /** @param {AuthState} state @param {{payload: {user: AuthUser, expectedUserId: string|number}}} action */
    refreshCredentials: (state, action) => {
      const { user, expectedUserId } = action.payload;
      if (
        state.user &&
        String(state.user.id) === String(expectedUserId) &&
        String(user.id) === String(expectedUserId)
      ) {
        state.user = user;
      }
    },
    /** @param {AuthState} state */
    logout: (state) => {
      state.user = null;
    },
  },
});

export const { setCredentials, refreshCredentials, logout } = authSlice.actions;

/** @param {{auth: AuthState}} state */
export const selectIsAuthenticated = (state) => !!state.auth.user;
/** @param {{auth: AuthState}} state */
export const selectCurrentUser = (state) => state.auth.user;

export default authSlice.reducer;
