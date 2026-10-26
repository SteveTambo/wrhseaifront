import { useState } from "react";
import i18n from "../../../i18n";
import {
  createAdDraft,
  deleteAdDraft,
  submitAdSubmission,
} from "../../../api/advertisingApi";
import type { AdSubmission } from "../../../api/advertisingApi";
import type { HeldFee } from "../../../hooks/payment/feePaymentTypes";
import { asApiError } from "../../../lib/apiErrorMessage";

export interface AdSubmissionPhoto {
  url: string;
  preview?: string;
}

interface Options {
  onChanged: () => void;
  onSubmitted: () => void;
  setPhotos: (photos: AdSubmissionPhoto[]) => void;
  setAgreed: (agreed: boolean) => void;
}

function submissionError(error: unknown, fallback: string) {
  const apiError = asApiError(error);
  return apiError.response?.data?.message || apiError.message || fallback;
}

export function useAdSubmissionActions({
  onChanged,
  onSubmitted,
  setPhotos,
  setAgreed,
}: Options) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [payDraft, setPayDraft] = useState<AdSubmission | null>(null);

  const startPayment = async (month: string, photos: AdSubmissionPhoto[]) => {
    setBusy(true);
    setError(null);
    try {
      const created = await createAdDraft({
        month,
        photoUrls: photos.map((photo) => photo.url),
        termsAccepted: true,
      });
      onChanged();
      setPayDraft(created);
    } catch (caught) {
      setError(submissionError(caught, i18n.t("ads.saveFailed")));
    } finally {
      setBusy(false);
    }
  };

  const removeDraft = async (draft: AdSubmission) => {
    setBusy(true);
    setError(null);
    try {
      await deleteAdDraft(draft.id);
      onChanged();
    } catch (caught) {
      setError(submissionError(caught, i18n.t("ads.deleteFailed")));
    } finally {
      setBusy(false);
    }
  };

  const paid = async (fee: HeldFee) => {
    if (!payDraft) return;
    if (!fee.intentId) {
      throw new Error(i18n.t("ads.intentMissing"));
    }
    await submitAdSubmission(payDraft.id, {
      intentId: fee.intentId,
      txSignature: fee.txSignature,
    });
    // No reload here: the payment dialog is still showing its success, and a
    // reload makes the page behind it read this month as already submitted
    // ("You already have a submitted entry…"). Closing the dialog reloads and
    // opens the Submitted list (closePayment).
  };

  const closePayment = (success: boolean) => {
    setPayDraft(null);
    if (success) {
      setPhotos([]);
      setAgreed(false);
      onSubmitted();
    } else {
      onChanged();
    }
  };

  return {
    busy,
    error,
    payDraft,
    setPayDraft,
    startPayment,
    removeDraft,
    paid,
    closePayment,
  };
}
