import { beforeEach, describe, expect, it, vi } from "vitest";
import useTicketActions from "./useTicketActions";
import type { TicketActionOptions } from "./useTicketActions";
import type { Ticket } from "./TicketRow";

const mocks = vi.hoisted(() => ({
  archiveUsedTickets: vi.fn(),
  archiveUnusedTickets: vi.fn(),
  restoreArchivedTickets: vi.fn(),
  fetchTicketByCode: vi.fn(),
  fetchTicketHistory: vi.fn(),
  redeemTicket: vi.fn(),
  unredeemTicket: vi.fn(),
}));

vi.mock("../../api/storeApi", () => mocks);

function makeOptions(
  overrides: Record<string, unknown> = {},
): TicketActionOptions {
  return {
    eventFilter: "ALL",
    checking: false,
    codeInput: "ticket-code",
    eventMismatch: null as { code: string } | null,
    result: null,
    undoing: false,
    historyRequestRef: { current: 0 },
    openHistoryCode: null,
    setChecking: vi.fn(),
    setResult: vi.fn(),
    setCodeInput: vi.fn(),
    setEventMismatch: vi.fn(),
    setAdmittingAnyway: vi.fn(),
    setUndoing: vi.fn(),
    setConfirmingUndo: vi.fn(),
    setArchiving: vi.fn(),
    setPage: vi.fn(),
    setError: vi.fn(),
    setConfirmingArchive: vi.fn(),
    setOpenHistoryCode: vi.fn(),
    setHistoryState: vi.fn(),
    setScannerOpen: vi.fn(),
    load: vi.fn(),
    ...overrides,
  } as TicketActionOptions;
}

/** These tests pass only the fields each case exercises. */
const asOptions = (options: object): TicketActionOptions =>
  options as unknown as TicketActionOptions;

describe("useTicketActions", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.redeemTicket.mockResolvedValue({
      message: "Admitted",
      data: { code: "ticket-code" },
    });
    mocks.fetchTicketByCode.mockResolvedValue({
      productId: "selected-event",
      admissionKind: "STANDARD",
    });
    mocks.fetchTicketHistory.mockResolvedValue([]);
    mocks.archiveUsedTickets.mockResolvedValue(undefined);
    mocks.archiveUnusedTickets.mockResolvedValue(undefined);
    mocks.restoreArchivedTickets.mockResolvedValue(undefined);
    mocks.unredeemTicket.mockResolvedValue(undefined);
  });

  it("admits a ticket and uses the selected event filter", async () => {
    const options = makeOptions({ eventFilter: "selected-event" });
    await useTicketActions(asOptions(options)).checkCode(
      "  /verify/ticket-code?source=qr  ",
    );
    expect(mocks.fetchTicketByCode).toHaveBeenCalledWith("ticket-code");
    expect(mocks.redeemTicket).toHaveBeenCalledWith(
      "ticket-code",
      "selected-event",
    );
    expect(options.setResult).toHaveBeenCalledWith(
      expect.objectContaining({ kind: "admitted", message: "Admitted" }),
    );
    expect(options.load).toHaveBeenCalledOnce();
  });

  it("rejects a cinema ticket for another screening without redeeming it", async () => {
    mocks.fetchTicketByCode.mockResolvedValue({
      productId: "other-event",
      admissionKind: "CINEMA",
      code: "screening-ticket",
    });
    const options = makeOptions({ eventFilter: "selected-event" });
    await useTicketActions(asOptions(options)).checkCode("screening-ticket");
    expect(options.setResult).toHaveBeenCalledWith(
      expect.objectContaining({ kind: "error", ticket: expect.any(Object) }),
    );
    expect(options.setEventMismatch).not.toHaveBeenCalled();
    expect(mocks.redeemTicket).not.toHaveBeenCalled();
  });

  it("asks before admitting a non-cinema ticket for another event", async () => {
    mocks.fetchTicketByCode.mockResolvedValue({
      productId: "other-event",
      admissionKind: "STANDARD",
    });
    const options = makeOptions({ eventFilter: "selected-event" });
    const actions = useTicketActions(asOptions(options));
    await actions.checkCode("ticket-code");
    expect(options.setEventMismatch).toHaveBeenCalledWith({
      code: "ticket-code",
      ticket: expect.any(Object),
    });
    options.eventMismatch = {
      code: "ticket-code",
      ticket: {
        productId: "other-event",
        admissionKind: "STANDARD",
      } as Ticket,
    };
    await actions.handleAdmitAnyway();
    expect(mocks.redeemTicket).toHaveBeenCalledWith(
      "ticket-code",
      "selected-event",
    );
    expect(options.setEventMismatch).toHaveBeenLastCalledWith(null);
  });

  it("reports unknown and already-used ticket responses distinctly", async () => {
    const options = makeOptions();
    mocks.redeemTicket.mockRejectedValueOnce({
      response: { status: 404, data: { message: "No ticket" } },
    });
    await useTicketActions(asOptions(options)).checkCode("missing");
    expect(options.setResult).toHaveBeenCalledWith({
      kind: "unknown",
      message: "No ticket",
    });

    mocks.redeemTicket.mockRejectedValueOnce({
      response: {
        status: 409,
        data: {
          code: "TICKET_USED",
          message: "Already used",
          data: { code: "used" },
        },
      },
    });
    await useTicketActions(asOptions(options)).checkCode("used");
    expect(options.setResult).toHaveBeenLastCalledWith(
      expect.objectContaining({ kind: "used", message: "Already used" }),
    );
  });

  it("undoes redemption and closes the confirmation", async () => {
    const options = makeOptions({
      result: { kind: "used", ticket: { code: "ticket-code" } },
    });
    await useTicketActions(asOptions(options)).handleUndo();
    expect(mocks.unredeemTicket).toHaveBeenCalledWith("ticket-code");
    expect(options.load).toHaveBeenCalledOnce();
    expect(options.setResult).toHaveBeenCalledWith(null);
    expect(options.setConfirmingUndo).toHaveBeenCalledWith(false);
  });

  it("clears used tickets and resets the list page", async () => {
    const options = makeOptions();
    await useTicketActions(asOptions(options)).handleClearUsed();
    expect(mocks.archiveUsedTickets).toHaveBeenCalledOnce();
    expect(options.setPage).toHaveBeenCalledWith(1);
    expect(options.setConfirmingArchive).toHaveBeenCalledWith(false);
  });
});
