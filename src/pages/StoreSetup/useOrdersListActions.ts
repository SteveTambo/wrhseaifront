import { useState } from "react";
import i18n from "../../i18n";
import "../../i18n/lazy";
import type { Dispatch, FormEvent, SetStateAction } from "react";
import {
  archiveDeliveredOrders,
  collectOrder,
  resolveOversoldOrder,
  restoreArchivedOrders,
} from "../../api/storeApi";
import { asApiError } from "../../lib/apiErrorMessage";
import type { MerchantOrder } from "./ordersListUtils";

export type CollectionResult = {
  kind: "collected" | "already" | "unknown" | "error";
  message?: string;
  order?: MerchantOrder;
};

export type Resolution = "FULFILLED" | "REFUNDED";
export type ResolveRequest = {
  order: MerchantOrder;
  resolution: Resolution;
};

function normalizeCollectionCode(raw: string) {
  const value = raw.trim();
  const match = value.match(/\/collect\/([^/?#\s]+)/);
  return match ? match[1] : value;
}

export default function useOrdersListActions(
  reloadOrders: () => void,
  setPage: Dispatch<SetStateAction<number>>,
  setActionError: Dispatch<SetStateAction<string | null>>,
) {
  const [codeInput, setCodeInput] = useState("");
  const [collecting, setCollecting] = useState(false);
  const [result, setResult] = useState<CollectionResult | null>(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [confirmingArchive, setConfirmingArchive] = useState(false);
  const [archiving, setArchiving] = useState(false);
  const [archived, setArchived] = useState(false);
  const [resolving, setResolving] = useState<ResolveRequest | null>(null);
  const [resolveNote, setResolveNote] = useState("");
  const [resolveBusy, setResolveBusy] = useState(false);

  const collectCode = async (raw: string) => {
    if (collecting) return;
    const code = normalizeCollectionCode(raw);
    if (!code) {
      setResult({
        kind: "unknown",
        message: i18n.t("merchant.useOrdersListActions.thatDidnTLookLike"),
      });
      return;
    }

    setCollecting(true);
    setResult(null);
    try {
      const response = await collectOrder(code);
      setResult({
        kind: "collected",
        message:
          typeof response.message === "string" ? response.message : undefined,
        order: response.data as MerchantOrder | undefined,
      });
      setCodeInput("");
      reloadOrders();
    } catch (error) {
      const apiError = asApiError(error);
      const data = apiError.response?.data;
      if (apiError.response?.status === 409) {
        setResult({
          kind: "already",
          message: data?.message,
          order: data?.data as MerchantOrder | undefined,
        });
        reloadOrders();
      } else if (apiError.response?.status === 404) {
        setResult({
          kind: "unknown",
          message: data?.message || "Not a valid collection code.",
        });
      } else {
        setResult({
          kind: "error",
          message: data?.message || "Could not check that code.",
        });
      }
    } finally {
      setCollecting(false);
    }
  };

  const handleCollect = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void collectCode(codeInput);
  };

  const handleScanned = (value: string) => {
    setScannerOpen(false);
    void collectCode(value);
  };

  const handleClearDelivered = async () => {
    setArchiving(true);
    try {
      if (archived) await restoreArchivedOrders();
      else await archiveDeliveredOrders();
      setPage(1);
      reloadOrders();
    } catch (error) {
      setActionError(
        asApiError(error).response?.data?.message ||
          i18n.t("merchant.useOrdersListActions.couldNotUpdateOrderArchives"),
      );
    } finally {
      setArchiving(false);
      setConfirmingArchive(false);
    }
  };

  const openResolve = (
    order: ResolveRequest["order"],
    resolution: Resolution,
  ) => {
    setActionError(null);
    setResolveNote("");
    setResolving({ order, resolution });
  };

  const handleResolve = async () => {
    if (!resolving || resolving.order.id === undefined) return;
    setResolveBusy(true);
    try {
      await resolveOversoldOrder(
        resolving.order.id,
        resolving.resolution,
        resolveNote.trim() || undefined,
      );
      reloadOrders();
    } catch (error) {
      const apiError = asApiError(error);
      if (apiError.response?.status === 409) reloadOrders();
      else {
        setActionError(
          apiError.response?.data?.message ||
            i18n.t("merchant.useOrdersListActions.couldNotUpdateThatOrder"),
        );
      }
    } finally {
      setResolveBusy(false);
      setResolving(null);
    }
  };

  return {
    codeInput,
    setCodeInput,
    collecting,
    result,
    scannerOpen,
    setScannerOpen,
    confirmingArchive,
    setConfirmingArchive,
    archiving,
    archived,
    setArchived,
    resolving,
    setResolving,
    resolveNote,
    setResolveNote,
    resolveBusy,
    handleCollect,
    handleScanned,
    handleClearDelivered,
    openResolve,
    handleResolve,
  };
}
