import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  removeItem,
  updateQuantity,
  type CartItem,
} from "../../redux/cartReducer";
import CartItemList from "./CartItemList";

const product: CartItem = {
  id: "shirt",
  title: "WRHSE Shirt",
  price: 25,
  isConsignment: false,
  supplierWallet: null,
  quantity: 2,
  tenantSlug: "store",
  areaIds: [],
};

describe("CartItemList", () => {
  it("updates and removes regular cart items", () => {
    const dispatch = vi.fn();
    render(
      <CartItemList products={[product]} currency="USDC" dispatch={dispatch} />,
    );

    fireEvent.click(
      screen.getByRole("button", { name: "Decrease quantity of WRHSE Shirt" }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Increase quantity of WRHSE Shirt" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Remove WRHSE Shirt" }));

    expect(dispatch).toHaveBeenNthCalledWith(
      1,
      updateQuantity({ id: "shirt", quantity: 1 }),
    );
    expect(dispatch).toHaveBeenNthCalledWith(
      2,
      updateQuantity({ id: "shirt", quantity: 3 }),
    );
    expect(dispatch).toHaveBeenNthCalledWith(
      3,
      removeItem({ id: "shirt", size: undefined }),
    );
  });

  it("shows event stage and seat labels without quantity controls", () => {
    const tickets = [
      {
        ...product,
        id: "event-ticket",
        title: "Festival",
        eventStage: "early_bird",
      },
      {
        ...product,
        id: "cinema-ticket",
        title: "Cinema",
        seatIds: ["A1", "A2"],
      },
    ];
    render(
      <CartItemList products={tickets} currency="USDC" dispatch={vi.fn()} />,
    );

    expect(screen.getByText("Ticket stage: Early bird")).toBeInTheDocument();
    expect(screen.getByText("Seats: A1, A2")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Increase quantity of Cinema" }),
    ).not.toBeInTheDocument();
  });

  it("caps cart increases at both size and total sneaker stock", () => {
    const products = [
      {
        ...product,
        id: "sneaker",
        size: "EU 40",
        quantity: 1,
        sizeStock: 2,
        productStock: 3,
      },
      {
        ...product,
        id: "sneaker",
        size: "EU 41",
        quantity: 2,
        sizeStock: 2,
        productStock: 3,
      },
    ];
    render(
      <CartItemList products={products} currency="USDC" dispatch={vi.fn()} />,
    );

    expect(
      screen.getAllByRole("button", {
        name: "Increase quantity of WRHSE Shirt",
      })[0],
    ).toBeDisabled();
    expect(
      screen.getAllByRole("button", {
        name: "Decrease quantity of WRHSE Shirt",
      })[0],
    ).toBeDisabled();
  });

  it("caps a cart line when that selected shoe size is fully reserved", () => {
    const sneaker = {
      ...product,
      id: "sneaker",
      size: "EU 40",
      quantity: 2,
      sizeStock: 2,
      productStock: 5,
    };
    render(
      <CartItemList products={[sneaker]} currency="USDC" dispatch={vi.fn()} />,
    );

    expect(
      screen.getByRole("button", {
        name: "Increase quantity of WRHSE Shirt",
      }),
    ).toBeDisabled();
  });
});
