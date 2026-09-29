// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import { afterEach, describe, expect, it, vi } from "vitest";
import { savePdf } from "./savePdf";

// What reaches the browser when a buyer saves a ticket or receipt. The
// failure this guards against: on an iPhone wallet browser, doc.save() shows
// a black screen and the buyer's only copy of their tickets is lost.

const fakeDoc = () => ({
  output: vi.fn(() => new Blob(["%PDF-1.3"], { type: "application/pdf" })),
  save: vi.fn(),
});

function stubShare({ canShare = true, share = vi.fn(async () => {}) } = {}) {
  Object.defineProperty(navigator, "canShare", {
    configurable: true,
    value: vi.fn(() => canShare),
  });
  Object.defineProperty(navigator, "share", {
    configurable: true,
    value: share,
  });
  return share;
}

const domError = (name) => Object.assign(new Error(name), { name });

afterEach(() => {
  delete navigator.canShare;
  delete navigator.share;
});

describe("savePdf", () => {
  it("downloads normally on desktop, even where the share sheet exists", async () => {
    const share = stubShare();
    const doc = fakeDoc();

    expect(await savePdf(doc, "wrhse-tickets-1.pdf", { mobile: false })).toBe(
      "saved",
    );
    expect(doc.save).toHaveBeenCalledWith("wrhse-tickets-1.pdf");
    expect(share).not.toHaveBeenCalled();
  });

  it("hands the PDF to the share sheet on a phone, and never navigates to it", async () => {
    const share = stubShare();
    const doc = fakeDoc();

    expect(await savePdf(doc, "wrhse-tickets-1.pdf", { mobile: true })).toBe(
      "shared",
    );
    expect(doc.save).not.toHaveBeenCalled();
    const [{ files }] = share.mock.calls[0];
    expect(files).toHaveLength(1);
    expect(files[0].name).toBe("wrhse-tickets-1.pdf");
    expect(files[0].type).toBe("application/pdf");
  });

  it("reports a closed share sheet as cancelled, so the buyer isn't let off the screen", async () => {
    stubShare({
      share: vi.fn(async () => Promise.reject(domError("AbortError"))),
    });
    const doc = fakeDoc();

    expect(await savePdf(doc, "t.pdf", { mobile: true })).toBe("cancelled");
    expect(doc.save).not.toHaveBeenCalled();
  });

  it("asks for another tap when the browser refuses because the tap was too long ago", async () => {
    stubShare({
      share: vi.fn(async () => Promise.reject(domError("NotAllowedError"))),
    });
    const doc = fakeDoc();

    expect(await savePdf(doc, "t.pdf", { mobile: true })).toBe("retry");
    // Not the black-screen download as a fallback.
    expect(doc.save).not.toHaveBeenCalled();
  });

  it("falls back to a download on a phone that can't share files", async () => {
    stubShare({ canShare: false });
    const doc = fakeDoc();

    expect(await savePdf(doc, "t.pdf", { mobile: true })).toBe("saved");
    expect(doc.save).toHaveBeenCalledWith("t.pdf");
  });

  it("falls back to a download on a phone with no share API at all", async () => {
    const doc = fakeDoc();

    expect(await savePdf(doc, "t.pdf", { mobile: true })).toBe("saved");
    expect(doc.save).toHaveBeenCalledWith("t.pdf");
  });
});
