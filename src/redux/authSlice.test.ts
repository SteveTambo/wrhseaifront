import { describe, it, expect } from "vitest";
import authReducer, {
  setCredentials,
  refreshCredentials,
  logout,
  selectIsAuthenticated,
  selectCurrentUser,
} from "./authSlice";

const user = { id: "u1", username: "jo", email: "jo@example.com" };

describe("authSlice", () => {
  it("starts logged out", () => {
    expect(authReducer(undefined, { type: "@@INIT" })).toEqual({
      user: null,
      sessionGeneration: 0,
    });
  });

  it("setCredentials stores the display-state user", () => {
    const state = authReducer(undefined, setCredentials({ user }));
    expect(state.user).toEqual(user);
    expect(state.sessionGeneration).toBe(1);
  });

  it("logout clears the user without needing a server round-trip", () => {
    const loggedIn = authReducer(undefined, setCredentials({ user }));
    expect(authReducer(loggedIn, logout()).user).toBeNull();
  });

  describe("refreshCredentials", () => {
    const refreshed = { ...user, username: "jo-updated" };
    const other = { ...user, id: "u2" };

    it("updates the signed-in user's profile", () => {
      const loggedIn = authReducer(undefined, setCredentials({ user }));
      const state = authReducer(
        loggedIn,
        refreshCredentials({ user: refreshed, expectedUserId: "u1" }),
      );
      expect(state.user?.username).toBe("jo-updated");
    });

    it("ignores a late refresh for an account that is no longer signed in", () => {
      const loggedIn = authReducer(undefined, setCredentials({ user }));
      const otherAccount = authReducer(
        loggedIn,
        refreshCredentials({ user: other, expectedUserId: "u2" }),
      );
      expect(otherAccount.user).toEqual(user);
      const mismatched = authReducer(
        loggedIn,
        refreshCredentials({ user: other, expectedUserId: "u1" }),
      );
      expect(mismatched.user).toEqual(user);
      const loggedOut = authReducer(
        undefined,
        refreshCredentials({ user, expectedUserId: "u1" }),
      );
      expect(loggedOut.user).toBeNull();
    });

    it("matches ids across string and number forms", () => {
      const loggedIn = authReducer(
        undefined,
        setCredentials({ user: { ...user, id: 7 } }),
      );
      expect(
        authReducer(
          loggedIn,
          refreshCredentials({
            user: { ...user, id: "7", username: "n" },
            expectedUserId: 7,
          }),
        ).user?.username,
      ).toBe("n");
    });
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
