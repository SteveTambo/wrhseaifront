// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import React from "react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import { MemoryRouter } from "react-router-dom";
import TicketsList from "./TicketsList";

const mockFetchMyTickets = vi.fn();
const mockFetchTicketEvents = vi.fn();
const mockFetchTicketAdmitters = vi.fn();
const mockFetchTicketHistory = vi.fn();
const mockRedeemTicket = vi.fn();
const mockUnredeemTicket = vi.fn();
const mockArchiveUsedTickets = vi.fn();
const mockArchiveUnusedTickets = vi.fn();
const mockFetchTicketByCode = vi.fn();

vi.mock("../../api/storeApi", () => ({
  archiveUnusedTickets: (...args) => mockArchiveUnusedTickets(...args),
  archiveUsedTickets: (...args) => mockArchiveUsedTickets(...args),
  fetchMyTickets: (...args) => mockFetchMyTickets(...args),
  fetchTicketByCode: (...args) => mockFetchTicketByCode(...args),
  fetchTicketEvents: (...args) => mockFetchTicketEvents(...args),
  fetchTicketAdmitters: (...args) => mockFetchTicketAdmitters(...args),
  fetchTicketHistory: (...args) => mockFetchTicketHistory(...args),
  redeemTicket: (...args) => mockRedeemTicket(...args),
  unredeemTicket: (...args) => mockUnredeemTicket(...args),
}));

vi.mock("../../components/TicketScanner/TicketScanner", () => ({
  default: () => null,
  isScanSupported: false,
}));

vi.mock("./StoreSessionContext", () => ({
  useStoreSession: () => ({ tenantSlug: "merchant-tenant" }),
}));

const makeStore = () =>
  configureStore({
    reducer: {
      auth: (state = { user: { id: "merchant-1", username: "merchant" } }) =>
        state,
    },
  });

describe("TicketsList", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFetchTicketEvents.mockResolvedValue([]);
    mockFetchTicketAdmitters.mockResolvedValue([]);
    mockFetchMyTickets.mockRejectedValue({
      response: {
        status: 500,
        data: { message: "Internal Server Error" },
      },
      message: "Request failed with status code 500",
    });
  });

  const renderList = () =>
    render(
      <Provider store={makeStore()}>
        <MemoryRouter>
          <TicketsList />
        </MemoryRouter>
      </Provider>,
    );

  // Rows carry a short ref, never the ticket code (see lib/scanSecrets.ts in
  // wrhseapi).
  const ticket = (ref, customerName) => ({
    id: ref,
    ref,
    customerName,
    productTitle: "Launch night",
    status: "VALID",
  });

  it("reports a server failure with a retry instead of claiming there are no tickets", async () => {
    renderList();

    expect(
      await screen.findByText(/Tickets couldn't be loaded right now/i),
    ).toBeInTheDocument();
    expect(screen.queryByText(/No tickets yet/i)).not.toBeInTheDocument();

    mockFetchMyTickets.mockResolvedValueOnce({
      tickets: [ticket("TKT-1", "Ada")],
      totalCount: 1,
    });
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));

    expect(await screen.findByText("Ref TKT-1")).toBeInTheDocument();
    expect(
      screen.queryByText(/Tickets couldn't be loaded right now/i),
    ).not.toBeInTheDocument();
  });

  it("ignores an older response that arrives after a newer search", async () => {
    let resolveFirst;
    mockFetchMyTickets
      .mockReturnValueOnce(
        new Promise((resolve) => {
          resolveFirst = resolve;
        }),
      )
      .mockResolvedValueOnce({
        tickets: [ticket("TKT-NEW", "Grace")],
        totalCount: 1,
      });
    renderList();

    fireEvent.change(screen.getByLabelText("Search tickets"), {
      target: { value: "grace" },
    });
    expect(await screen.findByText("Ref TKT-NEW")).toBeInTheDocument();

    resolveFirst({ tickets: [ticket("TKT-OLD", "Ada")], totalCount: 1 });
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(screen.getByText("Ref TKT-NEW")).toBeInTheDocument();
    expect(screen.queryByText("Ref TKT-OLD")).not.toBeInTheDocument();
  });

  it("drops a saved door event that no longer exists so scans aren't flagged", async () => {
    const key = "wrhse_ticket_event_filter_merchant-tenant";
    localStorage.setItem(key, "999");
    mockFetchTicketEvents.mockResolvedValue([
      { productId: 7, productTitle: "Launch night" },
    ]);
    mockFetchMyTickets.mockResolvedValue({ tickets: [], totalCount: 0 });
    mockRedeemTicket.mockResolvedValue({ message: "Admitted", data: null });

    renderList();
    await waitFor(() => expect(localStorage.getItem(key)).toBe("ALL"));

    fireEvent.change(screen.getByLabelText("Check a ticket"), {
      target: { value: "code-1" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Admit" }));

    await waitFor(() =>
      expect(mockRedeemTicket).toHaveBeenCalledWith("code-1"),
    );
    expect(mockFetchTicketByCode).not.toHaveBeenCalled();
    localStorage.removeItem(key);
  });
});
