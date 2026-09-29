// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import { renderWithQueryClient as render } from "../../test/renderWithQueryClient";
// Regression coverage for a "Products I shared" layout bug: the title/price
// block inside .storeSetupSharedProductHeading had no min-width, so a flex
// child with a white-space: nowrap title refuses to shrink below the full,
// untruncated title width. On a long title that stretched the whole row
// past the card, pushing the recipient-count badge out past the card's
// right edge — fully hidden behind the next card for a very long title, or
// just visibly spilling over the border for a shorter one.
//
// Two layers of coverage, since jsdom does no real layout and can't measure
// an actual visual overflow:
//   1. A component test asserting the DOM structure the fix depends on
//      (a dedicated, class-carrying title wrapper) and that the badge stays
//      visible and correctly grouped for both a long and a short title.
//   2. A source-level test on ProductsList.scss asserting the two CSS rules
//      that actually prevent the overflow (min-width: 0 on the title
//      wrapper, overflow: hidden on the card as a backstop) are present, so
//      a future edit can't silently drop them while the component test above
//      still passes on jsdom's layout-free DOM.
import React from "react";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { MemoryRouter } from "react-router-dom";
import ProductsList from "./ProductsList";

const mockFetchMyProducts = vi.fn();
const mockFetchSharedProducts = vi.fn();
const mockFetchProductsSharedByMe = vi.fn();
const mockFetchTeamMembers = vi.fn();
const mockUnshareProduct = vi.fn();

vi.mock("../../api/storeApi", () => ({
  fetchMyProducts: (...args) => mockFetchMyProducts(...args),
  fetchSharedProducts: (...args) => mockFetchSharedProducts(...args),
  fetchProductsSharedByMe: (...args) => mockFetchProductsSharedByMe(...args),
  shareProduct: vi.fn(),
  unshareProduct: (...args) => mockUnshareProduct(...args),
  deleteProduct: vi.fn(),
}));

vi.mock("../../api/accountApi", () => ({
  fetchTeamMembers: (...args) => mockFetchTeamMembers(...args),
}));

vi.mock("../../lib/toastStore", () => ({
  showToast: vi.fn(),
}));

// Long enough to reproduce the original bug report's "WRHSE Giveaway (Demo
// Title...)" card, whose badge disappeared behind the neighboring card.
const LONG_TITLE =
  "WRHSE Giveaway (Demo Title Campaign For The BX Artist Series, Long Enough To Overflow The Card)";

describe("ProductsList — 'Products I shared' title/badge layout", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUnshareProduct.mockResolvedValue(undefined);
    mockFetchMyProducts.mockResolvedValue([]);
    mockFetchSharedProducts.mockResolvedValue([]);
    mockFetchTeamMembers.mockResolvedValue([]);
    mockFetchProductsSharedByMe.mockResolvedValue([
      {
        id: 501,
        title: LONG_TITLE,
        price: "3.00",
        quantity: 97,
        img: "https://example.com/demo.jpg",
        sharedWith: [
          { id: "u-1", username: "ivanadevtest" },
          { id: "u-2", username: "stevetambo" },
        ],
      },
      {
        id: 502,
        title: "VIPWC Crew Neck (Black)",
        price: "25.00",
        quantity: 80,
        sharedWith: [{ id: "u-2", username: "stevetambo" }],
      },
    ]);
  });

  it("gives the title/price block its own shrinkable wrapper, keeping the recipient badge visible and grouped with its own card — long title", async () => {
    render(
      <MemoryRouter>
        <ProductsList />
      </MemoryRouter>,
    );

    await userEvent.click(
      await screen.findByRole("button", { name: "Products I shared" }),
    );

    const longTitleHeading = await screen.findByRole("heading", {
      name: LONG_TITLE,
    });

    // The title must live inside .storeSetupSharedProductTitleWrap — the
    // class ProductsList.scss keys min-width: 0 off of. Without this
    // wrapper (or without the rule), the row stretches to the title's full
    // width instead of truncating it.
    const titleWrap = longTitleHeading.closest(
      ".storeSetupSharedProductTitleWrap",
    );
    expect(titleWrap).not.toBeNull();

    // The badge is a sibling of the title wrapper inside the same heading
    // row — never nested inside it, and never detached elsewhere in the
    // tree the way it effectively was when pushed out past the card.
    const heading = titleWrap.closest(".storeSetupSharedProductHeading");
    const badge = within(heading).getByText("2");
    expect(badge).toHaveClass("storeSetupSharedProductBadge");
    expect(badge).toBeVisible();
  });

  it("keeps the recipient badge grouped with a shorter title too", async () => {
    render(
      <MemoryRouter>
        <ProductsList />
      </MemoryRouter>,
    );

    await userEvent.click(
      await screen.findByRole("button", { name: "Products I shared" }),
    );

    const shortTitleHeading = await screen.findByRole("heading", {
      name: "VIPWC Crew Neck (Black)",
    });
    const titleWrap = shortTitleHeading.closest(
      ".storeSetupSharedProductTitleWrap",
    );
    expect(titleWrap).not.toBeNull();

    const heading = titleWrap.closest(".storeSetupSharedProductHeading");
    const badge = within(heading).getByText("1");
    expect(badge).toHaveClass("storeSetupSharedProductBadge");
    expect(badge).toBeVisible();
  });

  it("removes only the selected recipient from a shared product", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <ProductsList />
      </MemoryRouter>,
    );

    await user.click(
      await screen.findByRole("button", { name: "Products I shared" }),
    );
    await user.click(
      await screen.findByRole("button", {
        name: `Remove ivanadevtest from ${LONG_TITLE}`,
      }),
    );

    expect(mockUnshareProduct).toHaveBeenCalledWith(501, "u-1");
    expect(screen.queryByText("ivanadevtest")).not.toBeInTheDocument();
    expect(screen.getAllByText("stevetambo")).toHaveLength(2);
    const remainingProduct = screen.getByRole("heading", { name: LONG_TITLE });
    expect(remainingProduct).toBeInTheDocument();
    expect(
      remainingProduct
        .closest(".storeSetupSharedProductCard")
        .querySelector(".storeSetupSharedProductBadge"),
    ).toHaveTextContent("1");
  });
});

// Extracts the full, brace-matched body of a top-level CSS/SCSS rule so
// nested blocks (media queries, &:hover, child selectors) don't confuse a
// naive regex into stopping at the first inner "}".
function extractRuleBody(source, selector) {
  const start = source.indexOf(selector);
  if (start === -1) return null;
  const openBrace = source.indexOf("{", start);
  if (openBrace === -1) return null;

  let depth = 0;
  for (let i = openBrace; i < source.length; i += 1) {
    if (source[i] === "{") depth += 1;
    if (source[i] === "}") {
      depth -= 1;
      if (depth === 0) {
        return source.slice(openBrace + 1, i);
      }
    }
  }
  return null;
}

describe("ProductsList.scss — shared-by-me card layout rules", () => {
  const scssPath = path.join(
    path.dirname(fileURLToPath(import.meta.url)),
    "ProductsList.scss",
  );
  const css = fs.readFileSync(scssPath, "utf8");

  it("sizes the title/price column down to 0 so long titles truncate instead of stretching the row", () => {
    const body = extractRuleBody(css, ".storeSetupSharedProductTitleWrap {");
    expect(body).not.toBeNull();
    expect(body).toMatch(/min-width:\s*0/);
  });

  it("clips the card's own overflow as a backstop against future overflow regressions", () => {
    const body = extractRuleBody(css, ".storeSetupSharedProductCard {");
    expect(body).not.toBeNull();
    expect(body).toMatch(/overflow:\s*hidden/);
  });
});
