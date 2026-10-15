import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import NavbarActionControls from "./NavbarActionControls";

vi.mock("./WalletButton", () => ({
  default: function WalletButtonMock(
    /** @type {{onClick: () => void, label: string}} */ props,
  ) {
    return <button onClick={props.onClick}>{props.label}</button>;
  },
}));
vi.mock("./AccountMenu", () => ({ default: () => null }));

function makeProps(overrides = {}) {
  return {
    handleWalletButtonClick: vi.fn(),
    shownWalletAddress: null,
    formatBalance: (/** @type {unknown} */ value) => String(value),
    usdcBalance: 5,
    accountMenuRef: { current: null },
    accountTriggerRef: { current: null },
    isAuthenticated: false,
    currentUser: null,
    accountMenuOpen: false,
    handleAccountIconClick: vi.fn(),
    loggingOut: false,
    logoutPending: false,
    handleLogout: vi.fn(),
    closeAccountMenu: vi.fn(),
    openSearch: vi.fn(),
    setOpen: vi.fn(),
    persistedStateReady: false,
    products: [{ id: 1 }],
    menuOpen: false,
    menuTriggerRef: { current: null },
    setMenuOpen: vi.fn(),
    tapFeedback: vi.fn(),
    ...overrides,
  };
}

describe("NavbarActionControls", () => {
  it("shows a hydration-safe cart count and toggles the drawer", () => {
    const props = makeProps();
    render(<NavbarActionControls props={props} />);
    const cart = screen.getByRole("button", { name: "Cart (0 items)" });
    fireEvent.click(cart);
    expect(props.setOpen).toHaveBeenCalledOnce();
    expect(props.setOpen.mock.calls[0][0](false)).toBe(true);
  });

  it("routes desktop and mobile search clicks to the shared search action", () => {
    const props = makeProps();
    render(<NavbarActionControls props={props} />);
    const searchButtons = screen.getAllByRole("button", {
      name: "Search products",
    });
    fireEvent.click(searchButtons[0]);
    fireEvent.click(searchButtons[1]);
    expect(props.openSearch).toHaveBeenCalledTimes(2);
    expect(props.tapFeedback).toHaveBeenCalledOnce();
  });

  it("provides haptic feedback and exposes the menu toggle state", () => {
    const props = makeProps();
    render(<NavbarActionControls props={props} />);
    const menu = screen.getByRole("button", { name: "Open menu" });
    expect(menu).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(menu);
    expect(props.tapFeedback).toHaveBeenCalledOnce();
    expect(props.setMenuOpen.mock.calls[0][0](false)).toBe(true);
  });
});
