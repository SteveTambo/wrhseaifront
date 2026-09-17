import { describe, it, expect } from "vitest";
import authReducer, {
  setCredentials,
  logout,
  selectIsAuthenticated,
  selectCurrentUser,
} from "./authSlice";

const user = { id: "u1", username: "jo", email: "jo@example.com" };

describe("authSlice", () => {
  it("starts logged out", () => {
    expect(authReducer(undefined, { type: "@@INIT" })).toEqual({ user: null });
  });

  it("setCredentials stores the display-state user", () => {
    const state = authReducer(undefined, setCredentials({ user }));
    expect(state.user).toEqual(user);
  });

  it("logout clears the user without needing a server round-trip", () => {
    const loggedIn = authReducer(undefined, setCredentials({ user }));
    expect(authReducer(loggedIn, logout()).user).toBeNull();
  });

  describe("selectors", () => {
    it("selectIsAuthenticated reflects whether a user is present", () => {
      expect(selectIsAuthenticated({ auth: { user: null } })).toBe(false);
      expect(selectIsAuthenticated({ auth: { user } })).toBe(true);
    });

    it("selectCurrentUser returns the stored user or null", () => {
      expect(selectCurrentUser({ auth: { user: null } })).toBeNull();
      expect(selectCurrentUser({ auth: { user } })).toEqual(user);
    });
  });
});
