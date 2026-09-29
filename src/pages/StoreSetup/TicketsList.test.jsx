// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import React from "react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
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

  it("falls back to an empty state instead of showing a raw 500 error banner", async () => {
    render(
      <Provider store={makeStore()}>
        <MemoryRouter>
          <TicketsList />
        </MemoryRouter>
      </Provider>,
    );

    expect(
      await screen.findByRole("heading", { name: "Tickets" }),
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText(/No tickets yet/i)).toBeInTheDocument();
    });

    expect(
      screen.queryByText(/Could not load your tickets/i),
    ).not.toBeInTheDocument();
  });
});
