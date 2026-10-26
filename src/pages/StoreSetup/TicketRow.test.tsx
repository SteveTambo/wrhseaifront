import React from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import TicketRow from "./TicketRow";

const ticket = {
  id: "ticket-1",
  productTitle: "Friday entry",
  ref: "abc123",
  status: "VALID",
  eventStage: "advance",
  eventDate: "2026-10-01T00:00:00.000Z",
  customerName: "Amina",
  customerEmail: "amina@example.com",
};

function renderRow(props = {}) {
  return render(
    <table>
      <tbody>
        <TicketRow ticket={ticket} toggleHistory={vi.fn()} {...props} />
      </tbody>
    </table>,
  );
}

describe("TicketRow", () => {
  it("never renders a ticket code, even if the API sent one", () => {
    const { container } = renderRow({
      ticket: { ...ticket, code: "SECRET-SCAN-CODE" },
    });
    expect(container.textContent).not.toContain("SECRET-SCAN-CODE");
  });

  it("shows ticket metadata and asks the parent to load its history", async () => {
    const user = userEvent.setup();
    const toggleHistory = vi.fn();
    renderRow({ toggleHistory });

    expect(screen.getByText("Friday entry")).toBeInTheDocument();
    expect(screen.getByText("Ticket stage: Advance")).toBeInTheDocument();
    expect(screen.getByText("Unused")).toBeInTheDocument();
    expect(screen.getByText("amina@example.com")).toBeInTheDocument();
    // The row shows a short non-secret ref, never a ticket code.
    expect(screen.getByText("Ref abc123")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "History" }));
    expect(toggleHistory).toHaveBeenCalledWith("ticket-1");
  });

  it("renders loading, empty, error and event history states", () => {
    const { rerender } = renderRow({
      openHistoryCode: "ticket-1",
      historyState: { loading: true },
    });
    expect(screen.getByRole("progressbar")).toBeInTheDocument();

    rerender(
      <table>
        <tbody>
          <TicketRow
            ticket={ticket}
            toggleHistory={vi.fn()}
            openHistoryCode="ticket-1"
            historyState={{ events: [] }}
          />
        </tbody>
      </table>,
    );
    expect(screen.getByText("Never scanned.")).toBeInTheDocument();

    rerender(
      <table>
        <tbody>
          <TicketRow
            ticket={ticket}
            toggleHistory={vi.fn()}
            openHistoryCode="ticket-1"
            historyState={{ error: "Could not load history." }}
          />
        </tbody>
      </table>,
    );
    expect(screen.getByText("Could not load history.")).toBeInTheDocument();

    rerender(
      <table>
        <tbody>
          <TicketRow
            ticket={{
              ...ticket,
              status: "REDEEMED",
              redeemedAt: "2026-10-02T12:00:00.000Z",
            }}
            toggleHistory={vi.fn()}
            openHistoryCode="ticket-1"
            historyState={{
              events: [
                {
                  id: "event-1",
                  type: "REDEEMED",
                  createdAt: "2026-10-02T12:00:00.000Z",
                  actorName: "Sam",
                },
                {
                  id: "event-2",
                  type: "UNREDEEMED",
                  createdAt: "2026-10-03T12:00:00.000Z",
                  actorName: null,
                },
              ],
            }}
          />
        </tbody>
      </table>,
    );
    expect(screen.getByText("Used")).toBeInTheDocument();
    expect(screen.getByText(/Admitted/)).toBeInTheDocument();
    expect(screen.getByText(/by Sam/)).toBeInTheDocument();
    expect(screen.getByText(/Undone/)).toBeInTheDocument();
  });
});

describe("TicketRow event end date", () => {
  it("shows the stored day to a viewer west of UTC", () => {
    // Format every date as a viewer in Sao Paulo would, unless the caller
    // names a time zone: read in local time, 1 November is 31 October there.
    const realFormat = Date.prototype.toLocaleDateString;
    const spy = vi
      .spyOn(Date.prototype, "toLocaleDateString")
      .mockImplementation(function (
        this: Date,
        locale?: Intl.LocalesArgument,
        options?: Intl.DateTimeFormatOptions,
      ) {
        return realFormat.call(this, locale, {
          timeZone: "America/Sao_Paulo",
          ...options,
        });
      });
    try {
      renderRow({
        ticket: { ...ticket, eventDate: "2026-11-01T00:00:00.000Z" },
      });
      const line = screen.getByText(/Event ends:/).textContent ?? "";
      expect(line).toMatch(/(01\/11\/2026|11\/1\/2026)/);
      expect(line).not.toMatch(/31\/10\/2026|10\/31\/2026/);
    } finally {
      spy.mockRestore();
    }
  });
});
