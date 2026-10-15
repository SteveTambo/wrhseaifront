import { useEffect, useRef } from "react";
import { isMobileBrowser } from "../../walletProviders";
import { savePdf } from "../../lib/savePdf";
import { showToast } from "../../lib/toastStore";
import {
  buildReceiptPdf,
  buildTicketsPdf,
  isStaleBuildError,
} from "../../lib/orderPdf";
import { isAdmission } from "../../lib/cinema";

type PdfBuilder = typeof buildTicketsPdf;
type BuiltPdf = Awaited<ReturnType<PdfBuilder>>;

/** @param {{ completedOrder: import("../../hooks/payment/types").CompletedOrder|import("../../hooks/useEvmPaymentFlow").Completed|null, setTicketsDownloaded: (value: boolean) => void, setTicketPdfFailed: (value: boolean) => void }} options */
export default function useCartPdf({
  completedOrder,
  setTicketsDownloaded,
  setTicketPdfFailed,
}: {
  completedOrder:
    | import("../../hooks/payment/types").CompletedOrder
    | import("../../hooks/useEvmPaymentFlow").Completed
    | null;
  setTicketsDownloaded: (value: boolean) => void;
  setTicketPdfFailed: (value: boolean) => void;
}) {
  const pdfRef = useRef<{
    build: PdfBuilder;
    pending: Promise<BuiltPdf>;
  } | null>(null);
  const hasProducts = completedOrder?.items?.some((item) => !isAdmission(item));

  useEffect(() => {
    pdfRef.current = null;
    if (!completedOrder || !isMobileBrowser()) return;
    const hasTickets = Boolean(completedOrder.tickets?.length);
    if (!hasTickets && !hasProducts) return;
    const build = hasTickets ? buildTicketsPdf : buildReceiptPdf;
    const pending = build(completedOrder);
    pending.catch(() => {});
    pdfRef.current = { build, pending };
  }, [completedOrder, hasProducts]);

  /** @param {PdfBuilder} build @param {() => void} onSaved @param {() => void} [onBuildFailed] */
  const downloadPdf = async (
    build: PdfBuilder,
    onSaved: () => void,
    onBuildFailed: () => void = () => {},
  ) => {
    if (!completedOrder) return;
    let pdf;
    try {
      const cachedPdf =
        pdfRef.current?.build === build ? pdfRef.current.pending : null;
      pdf = await (cachedPdf ?? build(completedOrder));
    } catch (err) {
      pdfRef.current = null;
      onBuildFailed();
      showToast(
        isStaleBuildError(err)
          ? "WRHSE was updated while this page was open, so the PDF couldn't be created. Your order is saved and the receipt was emailed to you."
          : "Could not create the PDF. Please try again.",
        "error",
        8000,
      );
      return;
    }
    let result;
    try {
      result = await savePdf(pdf.doc, pdf.filename);
    } catch {
      showToast("Could not save the PDF. Please try again.", "error");
      return;
    }
    if (result === "retry") {
      showToast("Your file is ready. Tap download again to save it.", "info");
      return;
    }
    if (result !== "cancelled") onSaved();
  };

  return {
    hasProducts,
    handleDownloadTickets: () => {
      if (!completedOrder?.tickets?.length) return;
      void downloadPdf(
        buildTicketsPdf,
        () => setTicketsDownloaded(true),
        () => setTicketPdfFailed(true),
      );
    },
    handleDownloadReceipt: () => {
      if (!completedOrder || !hasProducts) return;
      void downloadPdf(buildReceiptPdf, () => {});
    },
  };
}
