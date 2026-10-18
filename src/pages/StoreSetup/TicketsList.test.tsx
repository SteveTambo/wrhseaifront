import React from "react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import { MemoryRouter } from "react-router-dom";
import TicketsList from "./TicketsList";
import type {
  archiveUnusedTickets,
  restoreArchivedTickets,
  archiveUsedTickets,
  fetchMyTickets,
  fetchTicketByCode,
  fetchTicketEvents,
  fetchTicketAdmitters,
  fetchTicketHistory,
  redeemTicket,
  unredeemTicket,
} from "../../api/storeApi";

const mockFetchMyTickets = vi.fn();
const mockFetchTicketEvents = vi.fn();
const mockFetchTicketAdmitters = vi.fn();
const mockFetchTicketHistory = vi.fn();
const mockRedeemTicket = vi.fn();
const mockUnredeemTicket = vi.fn();
const mockArchiveUsedTickets = vi.fn();
const mockArchiveUnusedTickets = vi.fn();
const mockRestoreArchivedTickets = vi.fn();
const mockFetchTicketByCode = vi.fn();
const mockSession = vi.hoisted(() => ({ teamAccess: false }));

vi.mock("../../api/storeApi", () => ({
  archiveUnusedTickets: (...args: Parameters<typeof archiveUnusedTickets>) =>
    mockArchiveUnusedTickets(...args),
  restoreArchivedTickets: (
    ...args: Parameters<typeof restoreArchivedTickets>
  ) => mockRestoreArchivedTickets(...args),
  archiveUsedTickets: (...args: Parameters<typeof archiveUsedTickets>) =>
    mockArchiveUsedTickets(...args),
  fetchMyTickets: (...args: Parameters<typeof fetchMyTickets>) =>
    mockFetchMyTickets(...args),
  fetchTicketByCode: (...args: Parameters<typeof fetchTicketByCode>) =>
    mockFetchTicketByCode(...args),
  fetchTicketEvents: (...args: Parameters<typeof fetchTicketEvents>) =>
    mockFetchTicketEvents(...args),
  fetchTicketAdmitters: (...args: Parameters<typeof fetchTicketAdmitters>) =>
    mockFetchTicketAdmitters(...args),
  fetchTicketHistory: (...args: Parameters<typeof fetchTicketHistory>) =>
    mockFetchTicketHistory(...args),
  redeemTicket: (...args: Parameters<typeof redeemTicket>) =>
    mockRedeemTicket(...args),
  unredeemTicket: (...args: Parameters<typeof unredeemTicket>) =>
    mockUnredeemTicket(...args),
}));

vi.mock("../../components/TicketScanner/TicketScanner", () => ({
  default: () => null,
  isScanSupported: false,
}));

vi.mock("./StoreSessionContext", () => ({
  useStoreSession: () => ({
    tenantSlug: "merchant-tenant",
    teamAccess: mockSession.teamAccess,
  }),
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
    mockSession.teamAccess = false;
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

  it("uses the assigned store scope and hides merchant bulk controls for teammates", async () => {
    mockSession.teamAccess = true;
    mockFetchMyTickets.mockResolvedValue({ tickets: [], totalCount: 0 });
    renderList();
    await waitFor(() =>
      expect(mockFetchMyTickets).toHaveBeenCalledWith(
        expect.objectContaining({ teamTenantSlug: "merchant-tenant" }),
      ),
    );
    expect(mockFetchTicketEvents).toHaveBeenCalledWith("merchant-tenant");
    expect(mockFetchTicketAdmitters).toHaveBeenCalledWith("merchant-tenant");
    expect(
      screen.queryByRole("button", {
        name: /Clear used|Clear unused|Restore all/,
      }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Admit" })).toBeInTheDocument();
  });

  it("browses archives and restores only after confirmation", async () => {
    mockFetchMyTickets.mockResolvedValue({ tickets: [], totalCount: 0 });
    mockRestoreArchivedTickets.mockResolvedValue(1);
    renderList();
    await waitFor(() => expect(mockFetchMyTickets).toHaveBeenCalled());
    fireEvent.click(screen.getByRole("button", { name: "Archived" }));
    await waitFor(() =>
      expect(mockFetchMyTickets).toHaveBeenLastCalledWith(
        expect.objectContaining({ archived: true, page: 1 }),
      ),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Restore all archived" }),
    );
    expect(mockRestoreArchivedTickets).not.toHaveBeenCalled();
    fireEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: "Restore all archived",
      }),
    );
    await waitFor(() =>
      expect(mockRestoreArchivedTickets).toHaveBeenCalledTimes(1),
    );
    expect(mockArchiveUsedTickets).not.toHaveBeenCalled();
    expect(mockArchiveUnusedTickets).not.toHaveBeenCalled();
  });

  it("explains and confirms the expired-unused archive action", async () => {
    mockFetchMyTickets.mockResolvedValue({ tickets: [], totalCount: 0 });
    mockArchiveUnusedTickets.mockResolvedValue(0);
    renderList();
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Go" })).toBeEnabled(),
    );
    fireEvent.click(screen.getByRole("button", { name: "Unused" }));
    await screen.findByRole("button", { name: "Clear expired unused" });
    fireEvent.click(
      screen.getByRole("button", { name: "Clear expired unused" }),
    );
    expect(
      screen.getByText(/Upcoming and undated tickets stay active/),
    ).toBeInTheDocument();
    fireEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: "Clear expired unused",
      }),
    );
    await waitFor(() =>
      expect(mockArchiveUnusedTickets).toHaveBeenCalledTimes(1),
    );
  });

  // Rows carry a short ref, never the ticket code (see lib/scanSecrets.ts in
  // wrhseapi).
  const ticket = (ref: string, customerName: string) => ({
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
    let resolveFirst!: (value: unknown) => void;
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

  it("does not offer an Admit anyway override for a ticket from another screening", async () => {
    const key = "wrhse_ticket_event_filter_merchant-tenant";
    localStorage.setItem(key, "8");
    mockFetchTicketEvents.mockResolvedValue([
      {
        productId: 7,
        productTitle: "Matinee",
        admissionKind: "CINEMA",
        cinema: {
          startsAt: "2030-01-01T16:00:00.000Z",
          timezone: "Africa/Nairobi",
          auditorium: "Screen 1",
        },
      },
      {
        productId: 8,
        productTitle: "Evening show",
        admissionKind: "CINEMA",
        cinema: {
          startsAt: "2030-01-01T19:00:00.000Z",
          timezone: "Africa/Nairobi",
          auditorium: "Screen 2",
        },
      },
    ]);
    mockFetchMyTickets.mockResolvedValue({ tickets: [], totalCount: 0 });
    mockFetchTicketByCode.mockResolvedValue({
      productId: 7,
      productTitle: "Matinee",
      admissionKind: "CINEMA",
      cinema: { auditorium: "Screen 1" },
    });

    renderList();
    await waitFor(() =>
      expect(screen.getByLabelText("Event / screening")).toHaveValue("8"),
    );
    fireEvent.change(screen.getByLabelText("Check a ticket"), {
      target: { value: "cinema-ticket" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Admit" }));

    expect(
      await screen.findByText(/Select its screening before scanning again/i),
    ).toBeInTheDocument();
    expect(screen.queryByRole("dialog", { name: "Wrong event?" })).toBeNull();
    expect(mockRedeemTicket).not.toHaveBeenCalled();
    localStorage.removeItem(key);
  });

  it("reports refunded Cinema tickets as invalid instead of already used", async () => {
    mockFetchMyTickets.mockResolvedValue({ tickets: [], totalCount: 0 });
    mockRedeemTicket.mockRejectedValue({
      response: {
        status: 409,
        data: {
          code: "ORDER_REFUNDED",
          message:
            "This ticket's order was refunded, so it is no longer valid.",
        },
      },
    });

    renderList();
    fireEvent.change(screen.getByLabelText("Check a ticket"), {
      target: { value: "refunded-cinema-ticket" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Admit" }));

    expect(
      await screen.findByText(
        "This ticket's order was refunded, so it is no longer valid.",
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText("Already used")).not.toBeInTheDocument();
  });
});
