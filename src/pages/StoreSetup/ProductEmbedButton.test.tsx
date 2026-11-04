import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { renderWithQueryClient } from "../../test/renderWithQueryClient";
import { ProductsTable } from "./ProductsListViews";

describe("product embed code", () => {
  it("shows the product iframe snippet in a dialog", async () => {
    renderWithQueryClient(
      <MemoryRouter>
        <ProductsTable
          items={[{ id: "sample-product", title: "Sample product" }]}
          tab="owned"
        />
      </MemoryRouter>,
    );

    await userEvent.click(
      screen.getByRole("button", { name: "View embed code" }),
    );

    expect(await screen.findByRole("dialog")).toHaveTextContent(
      "/embed/product/sample-product",
    );
    expect(
      screen.getByRole("button", { name: "Copy embed code" }),
    ).toBeVisible();
  });
});
