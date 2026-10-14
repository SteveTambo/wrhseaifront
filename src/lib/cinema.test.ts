import { describe, it, expect } from "vitest";
import {
  screeningInstant,
  screeningInput,
  screeningPayload,
  isAdmission,
} from "./cinema";
import cartReducer, { addToCart } from "../redux/cartReducer";

describe("cinema checkout boundaries", () => {
  const ticket = {
    id: 1,
    title: "Film",
    price: 10,
    admissionKind: "CINEMA",
    cinema: { id: "show-1" },
    areaSlugs: ["cinema"],
    tenantSlug: "cinema",
  };
  const popcorn = {
    id: 2,
    title: "Popcorn",
    price: 5,
    areaSlugs: ["food"],
    tenantSlug: "cinema",
  };
  it("preserves Food separation within one cinema storefront, in both directions", () => {
    let state = cartReducer(undefined, addToCart(ticket));
    state = cartReducer(state, addToCart(ticket));
    expect(state.products[0].quantity).toBe(2);
    expect(state.products[0].cinema).toEqual({ id: "show-1" });
    state = cartReducer(state, addToCart(popcorn));
    expect(state.products.map((p) => p.id)).toEqual([2]);
    state = cartReducer(state, addToCart(ticket));
    expect(state.products.map((p) => p.id)).toEqual([1]);
  });
  it("prevents another screening or retail product joining the ticket checkout", () => {
    const state = cartReducer(undefined, addToCart(ticket));
    expect(
      cartReducer(state, addToCart({ ...ticket, id: 3 })).products,
    ).toHaveLength(1);
    expect(
      cartReducer(state, addToCart({ id: 4, title: "Shirt", price: 5 }))
        .products,
    ).toHaveLength(1);
  });
  it("keeps cinema and legacy event admissions distinct from concessions", () => {
    expect(isAdmission(ticket)).toBe(true);
    expect(isAdmission({ eventStage: "advance" })).toBe(true);
    expect(isAdmission(popcorn)).toBe(false);
  });
});

describe("venue time", () => {
  it("converts Nairobi screening time independently of browser timezone", () => {
    expect(screeningInstant("2030-01-01T19:30", "Africa/Nairobi")).toBe(
      "2030-01-01T16:30:00.000Z",
    );
    expect(
      screeningInput({
        startsAt: "2030-01-01T16:30:00.000Z",
        timezone: "Africa/Nairobi",
      }).startsAt,
    ).toBe("2030-01-01T19:30");
  });
  it("refuses nonexistent and ambiguous daylight-saving times", () => {
    expect(() =>
      screeningInstant("2026-03-08T02:30", "America/New_York"),
    ).toThrow(/daylight saving/);
    expect(() =>
      screeningInstant("2026-11-01T01:30", "America/New_York"),
    ).toThrow(/daylight saving/);
  });
  it("refuses admission closing before the film starts", () => {
    expect(() =>
      screeningPayload({
        ...screeningInput(),
        movieTitle: "Film",
        auditorium: "Screen 1",
        venueAddress: "Nairobi",
        capacity: 50,
        startsAt: "2030-01-01T19:30",
        endsAt: "2030-01-01T21:30",
        salesCloseAt: "2030-01-01T19:00",
        admissionOpensAt: "2030-01-01T19:00",
        admissionClosesAt: "2030-01-01T19:10",
      }),
    ).toThrow(/in order/);
  });
});
