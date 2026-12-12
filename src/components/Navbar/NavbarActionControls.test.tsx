import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import NavbarActionControls from "./NavbarActionControls";

vi.mock("./AccountMenu", () => ({ default: () => null }));

function makeProps() {
  return {
    handleWalletButtonClick: vi.fn(),
    walletButtonLabel: "5 USDC",
    connectedWalletName: "MetaMask",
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
  };
}

describe("NavbarActionControls", () => {
  it("shows the connected wallet name as a badge beside the balance", () => {
    render(<NavbarActionControls props={makeProps()} />);
    expect(screen.getByText("MetaMask")).toHaveClass("walletBtnBadge");
    expect(
      screen.getByRole("button", { name: /5 USDC.*MetaMask/ }),
    ).toBeInTheDocument();
  });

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
