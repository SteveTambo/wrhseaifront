import { afterEach, describe, expect, it, vi } from "vitest";
import type { jsPDF } from "jspdf";
import { savePdf } from "./savePdf";

const writeFile = vi.hoisted(() =>
  vi.fn(async () => ({ uri: "file:///cache/wrhse.pdf" })),
);
const nativeShare = vi.hoisted(() => vi.fn(async () => ({})));
vi.mock("@capacitor/filesystem", () => ({
  Filesystem: { writeFile },
  Directory: { Cache: "CACHE" },
}));
vi.mock("@capacitor/share", () => ({ Share: { share: nativeShare } }));

// What reaches the browser when a buyer saves a ticket or receipt. The
// failure this guards against: on an iPhone wallet browser, doc.save() shows
// a black screen and the buyer's only copy of their tickets is lost.

const fakeDoc = () => ({
  output: vi.fn((kind: "datauristring" | "blob") =>
    kind === "datauristring"
      ? "data:application/pdf;filename=x.pdf;base64,JVBERi0="
      : new Blob(["%PDF-1.3"], { type: "application/pdf" }),
  ),
  save: vi.fn(),
});

function stubShare({
  canShare = true,
  share = vi.fn(async (_data: { files?: File[]; title?: string }) => {}),
}: {
  canShare?: boolean;
  share?: ReturnType<
    typeof vi.fn<(data: { files?: File[]; title?: string }) => Promise<void>>
  >;
} = {}) {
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

const domError = (name: string) => Object.assign(new Error(name), { name });

const asPdf = (doc: ReturnType<typeof fakeDoc>) => doc as unknown as jsPDF;

afterEach(() => {
  Reflect.deleteProperty(navigator, "canShare");
  Reflect.deleteProperty(navigator, "share");
});

describe("savePdf", () => {
  it("downloads normally on desktop, even where the share sheet exists", async () => {
    const share = stubShare();
    const doc = fakeDoc();

    expect(
      await savePdf(asPdf(doc), "wrhse-tickets-1.pdf", { mobile: false }),
    ).toBe("saved");
    expect(doc.save).toHaveBeenCalledWith("wrhse-tickets-1.pdf");
    expect(share).not.toHaveBeenCalled();
  });

  it("hands the PDF to the share sheet on a phone, and never navigates to it", async () => {
    const share = stubShare();
    const doc = fakeDoc();

    expect(
      await savePdf(asPdf(doc), "wrhse-tickets-1.pdf", { mobile: true }),
    ).toBe("shared");
    expect(doc.save).not.toHaveBeenCalled();
    const firstCall = share.mock.calls[0]?.[0];
    expect(firstCall).toBeDefined();
    expect(firstCall?.files).toHaveLength(1);
    const file = firstCall?.files?.[0];
    expect(file?.name).toBe("wrhse-tickets-1.pdf");
    expect(file?.type).toBe("application/pdf");
  });

  it("reports a closed share sheet as cancelled, so the buyer isn't let off the screen", async () => {
    stubShare({
      share: vi.fn(async () => Promise.reject(domError("AbortError"))),
    });
    const doc = fakeDoc();

    expect(await savePdf(asPdf(doc), "t.pdf", { mobile: true })).toBe(
      "cancelled",
    );
    expect(doc.save).not.toHaveBeenCalled();
  });

  it("asks for another tap when the browser refuses because the tap was too long ago", async () => {
    stubShare({
      share: vi.fn(async () => Promise.reject(domError("NotAllowedError"))),
    });
    const doc = fakeDoc();

    expect(await savePdf(asPdf(doc), "t.pdf", { mobile: true })).toBe("retry");
    // Not the black-screen download as a fallback.
    expect(doc.save).not.toHaveBeenCalled();
  });

  it("falls back to a download on a phone that can't share files", async () => {
    stubShare({ canShare: false });
    const doc = fakeDoc();

    expect(await savePdf(asPdf(doc), "t.pdf", { mobile: true })).toBe("saved");
    expect(doc.save).toHaveBeenCalledWith("t.pdf");
  });

  it("falls back to a download on a phone with no share API at all", async () => {
    const doc = fakeDoc();

    expect(await savePdf(asPdf(doc), "t.pdf", { mobile: true })).toBe("saved");
    expect(doc.save).toHaveBeenCalledWith("t.pdf");
  });

  it("writes the PDF to the cache and shares it from the Android app", async () => {
    const doc = fakeDoc();

    expect(
      await savePdf(asPdf(doc), "wrhse-receipt-1.pdf", { native: true }),
    ).toBe("shared");
    expect(writeFile).toHaveBeenCalledWith({
      path: "wrhse-receipt-1.pdf",
      data: "JVBERi0=",
      directory: "CACHE",
    });
    expect(nativeShare).toHaveBeenCalledWith({
      title: "wrhse-receipt-1.pdf",
      url: "file:///cache/wrhse.pdf",
    });
    expect(doc.save).not.toHaveBeenCalled();
  });

  it("reports a dismissed native share sheet as cancelled", async () => {
    nativeShare.mockRejectedValueOnce(new Error("Share canceled"));

    expect(
      await savePdf(asPdf(fakeDoc()), "wrhse-receipt-1.pdf", { native: true }),
    ).toBe("cancelled");
  });
});
