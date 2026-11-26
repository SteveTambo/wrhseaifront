import { useEffect, useRef, useState } from "react";
import { http } from "../../api/httpClient";
import type { CompletedOrder } from "../../hooks/payment/types";
import i18n from "../../i18n";
import { cancelUnboundArcScan } from "../../lib/arcScanPay";
import type { CartItem } from "../../redux/cartReducer";
import useArcWalletConnect from "./useArcWalletConnect";

export type ArcScanView = {
  intentId: string;
  paymentMethod: "USDC";
  expiresAt: string;
  checkoutToken: string;
  totalUsdc?: number;
  qrUrl: string;
  payer?: string | null;
  cancelled?: boolean;
};

type SessionStatus = {
  status: string;
  expiresAt: string;
  canReplace?: boolean;
  intentId?: string | null;
  checkoutToken?: string | null;
  totalUsdc?: number | null;
  breakdown?: CompletedOrder["totals"];
  catalogItems?: CompletedOrder["items"];
  orderId?: number | null;
  txSignature?: string | null;
  payer?: string | null;
  collectionCode?: string | null;
  tickets?: unknown[];
};

type ReadArcScan = (
  current: ArcScanView,
  checkReplacement?: boolean,
) => Promise<SessionStatus>;

async function createArcScanQr(
  products: CartItem[],
  customer: Record<string, unknown>,
  startWalletConnect: (
    token: string,
    onUri: (uri: string) => void,
  ) => Promise<string>,
  updateQr: (token: string, uri: string) => void,
) {
  const { data } = await http.post<{ token: string; expiresAt: string }>(
    "/webthree/evm/arc-scan",
    {
      lineItems: products.map((item) => ({
        productId: item.id,
        quantity: item.quantity,
        ...(item.size ? { size: item.size } : {}),
        ...(item.seatIds?.length ? { seatIds: item.seatIds } : {}),
      })),
      customer,
      paymentMethod: "USDC",
    },
  );
  let qrUrl: string;
  try {
    qrUrl = await startWalletConnect(data.token, (uri) =>
      updateQr(data.token, uri),
    );
  } catch (cause) {
    await cancelUnboundArcScan(data.token);
    throw cause;
  }
  return { ...data, qrUrl };
}

async function replaceArcScanSession(options: {
  current: ArcScanView;
  status: string;
  customer: Record<string, unknown>;
  cancelWalletConnect: (token: string) => Promise<void>;
  read: ReadArcScan;
  start: (customer: Record<string, unknown>) => Promise<void>;
  markCancelled: () => void;
}) {
  const {
    current,
    status,
    customer,
    cancelWalletConnect,
    read,
    start,
    markCancelled,
  } = options;
  if (status === "cancelled" || current.cancelled) {
    await cancelWalletConnect(current.checkoutToken);
    await start(customer);
    return;
  }
  const cancellation = await cancelUnboundArcScan(current.checkoutToken);
  if (cancellation.cancelled) {
    await cancelWalletConnect(current.checkoutToken);
    markCancelled();
    await start(customer);
    return;
  }
  if (cancellation.reason === "paid") {
    await read(current);
    return;
  }
  const data = await read(current, true);
  if (data.canReplace) {
    await cancelWalletConnect(current.checkoutToken);
    await start(customer);
    return;
  }
  throw new Error(i18n.t("checkout.scan.arcStillSettling"));
}

async function recheckArcScanSession(options: {
  current: ArcScanView | null;
  hasWalletConnectFlow: (token: string) => boolean;
  retryWalletConnect: (
    token: string,
    onUri: (uri: string) => void,
  ) => Promise<void>;
  read: ReadArcScan;
  updateQr: (token: string, uri: string) => void;
}) {
  const { current, hasWalletConnectFlow, retryWalletConnect, read, updateQr } =
    options;
  if (!current) return;
  if (hasWalletConnectFlow(current.checkoutToken)) {
    await retryWalletConnect(current.checkoutToken, (uri) =>
      updateQr(current.checkoutToken, uri),
    );
    return;
  }
  await read(current);
}

function receiptFor(
  scan: ArcScanView,
  data: SessionStatus,
  customer: Record<string, unknown>,
): CompletedOrder & { paymentChain: string } {
  if (!data.breakdown || !data.catalogItems?.length)
    throw new Error("The settled Arc receipt is incomplete.");
  return {
    intentId: data.intentId || scan.intentId,
    checkoutToken: data.checkoutToken || scan.checkoutToken,
    orderId: String(data.orderId),
    date: new Date(),
    paymentMethod: "USDC",
    txSignature: data.txSignature || "",
    walletAddress: data.payer || "",
    paymentChain: "evm:5042002",
    customer,
    items: data.catalogItems,
    totals: data.breakdown,
    paidAmount: data.totalUsdc ?? data.breakdown.total,
    collectionCode: data.collectionCode,
    tickets: data.tickets,
  };
}

function useArcScanPolling(
  scan: ArcScanView | null,
  receipt: CompletedOrder | null,
  read: ReadArcScan,
  setError: (error: string | null) => void,
) {
  useEffect(() => {
    if (!scan || receipt) return undefined;
    let stop = false;
    const tick = () => {
      void read(scan).catch((cause: unknown) => {
        if (!stop)
          setError(
            cause instanceof Error
              ? cause.message
              : "Could not check this payment.",
          );
      });
    };
    const timer = window.setInterval(tick, 3000);
    tick();
    return () => {
      stop = true;
      window.clearInterval(timer);
    };
    // The poll follows this code until it is paid or replaced.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scan?.checkoutToken, receipt]);
}

export default function useArcDesktopScan(options: {
  products: CartItem[];
  setStep: (step: string) => void;
  setOpen: (open: boolean) => void;
}) {
  const [scan, setScan] = useState<ArcScanView | null>(null);
  const [receipt, setReceipt] = useState<
    (CompletedOrder & { paymentChain: string }) | null
  >(null);
  const [status, setStatus] = useState("waiting");
  const [error, setError] = useState<string | null>(null);
  const [replacing, setReplacing] = useState(false);
  const walletConnect = useArcWalletConnect(options.products);
  const customerRef = useRef<Record<string, unknown>>({});
  const scanRef = useRef(scan);
  const replacingRef = useRef(false);
  scanRef.current = scan;

  const read = async (current: ArcScanView, checkReplacement = false) => {
    const { data } = await http.get<SessionStatus>(
      `/webthree/evm/arc-scan/${encodeURIComponent(current.checkoutToken)}`,
      checkReplacement ? { params: { checkReplacement: "true" } } : undefined,
    );
    const isCurrent = () =>
      scanRef.current?.checkoutToken === current.checkoutToken;
    if (isCurrent()) setStatus(data.status);
    setScan((previous) =>
      previous?.checkoutToken === current.checkoutToken
        ? {
            ...previous,
            expiresAt:
              data.status === "cancelled"
                ? new Date().toISOString()
                : data.expiresAt || previous.expiresAt,
            intentId: data.intentId || previous.intentId,
            payer: data.payer,
            cancelled: data.status === "cancelled",
            ...(typeof data.totalUsdc === "number"
              ? { totalUsdc: data.totalUsdc }
              : {}),
          }
        : previous,
    );
    if (
      isCurrent() &&
      data.status === "paid" &&
      data.orderId &&
      data.txSignature
    ) {
      setReceipt(receiptFor(current, data, customerRef.current));
      options.setStep("SUCCESS");
      options.setOpen(true);
    }
    return data;
  };

  useArcScanPolling(scan, receipt, read, setError);

  const start = async (customer: Record<string, unknown>) => {
    walletConnect.assertConfigured();
    customerRef.current = customer;
    const session = await createArcScanQr(
      options.products,
      customer,
      walletConnect.start,
      (token, uri) => {
        setScan((previous) =>
          previous?.checkoutToken === token
            ? { ...previous, qrUrl: uri }
            : previous,
        );
      },
    );
    setReceipt(null);
    setError(null);
    setStatus("waiting");
    setScan({
      intentId: session.token,
      paymentMethod: "USDC",
      expiresAt: session.expiresAt,
      checkoutToken: session.token,
      qrUrl: session.qrUrl,
      payer: null,
      cancelled: false,
    });
    options.setStep("SCAN");
    options.setOpen(true);
  };

  const replace = async () => {
    const current = scanRef.current;
    if (!current || replacingRef.current) return;
    replacingRef.current = true;
    setReplacing(true);
    try {
      await replaceArcScanSession({
        current,
        status,
        customer: customerRef.current,
        cancelWalletConnect: walletConnect.cancel,
        read,
        start,
        markCancelled: () => {
          setStatus("cancelled");
          setScan((previous) =>
            previous
              ? {
                  ...previous,
                  cancelled: true,
                  expiresAt: new Date().toISOString(),
                }
              : previous,
          );
        },
      });
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : i18n.t("checkout.arcPay.failed"),
      );
    } finally {
      replacingRef.current = false;
      setReplacing(false);
    }
  };

  const recheck = async () => {
    await recheckArcScanSession({
      current: scanRef.current,
      hasWalletConnectFlow: walletConnect.hasFlow,
      retryWalletConnect: walletConnect.retry,
      read,
      updateQr: (token, uri) => {
        setScan((previous) =>
          previous?.checkoutToken === token
            ? { ...previous, qrUrl: uri }
            : previous,
        );
      },
    });
  };

  return {
    arcScan: scan,
    arcReceipt: receipt,
    arcScanError: walletConnect.error ?? error,
    arcScanWaiting:
      (status === "waiting" || status === "bound") && !walletConnect.failed,
    arcScanLoading: replacing || walletConnect.busy,
    startArcScan: start,
    replaceArcScan: replace,
    recheckArcScan: recheck,
    hasPendingArcScan: Boolean(scan) && !receipt,
  };
}
