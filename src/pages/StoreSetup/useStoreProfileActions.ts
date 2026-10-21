import type { Dispatch, SetStateAction } from "react";
import i18n from "../../i18n";
import "../../i18n/lazy";
import type { StoreProfile } from "../../api/storeProfileApi";
import type { HeldFee } from "../../hooks/payment/feePaymentTypes";
import { failValidation } from "../../lib/formValidation";
import type {
  PaidStoreFee,
  PendingStoreSave,
  ProductAreaRefs,
  StoreArea,
} from "./storeProfileActionTypes";
import type { StoreProfileDraft } from "./useStoreProfileDraft";
import {
  handlePaidStorePublication,
  persistStoreProfile,
  saveStoreProfileAreas,
  submitStoreProfile,
} from "./storeProfileActions";
import {
  formatFeeDate,
  isUnchangedLegacyLocation,
} from "./storeProfileHelpers";

interface StoreProfileActionOptions {
  areas: StoreArea[];
  form: StoreProfileDraft;
  store: StoreProfile | null;
  tenantSlug: string | undefined;
  savedAreaSlugs: string[];
  products: ProductAreaRefs[];
  needsPublicationFee: boolean;
  setSaving: Dispatch<SetStateAction<boolean>>;
  setSavingAreas: Dispatch<SetStateAction<boolean>>;
  setSavedAreaSlugs: Dispatch<SetStateAction<string[]>>;
  setError: Dispatch<SetStateAction<string | null>>;
  setSuccess: Dispatch<SetStateAction<string | null>>;
  updateProfileCache: (
    store: StoreProfile,
    options?: { areasOnly?: boolean },
  ) => void;
  setStore: Dispatch<SetStateAction<StoreProfile | null>>;
  setShareToken: Dispatch<SetStateAction<string | null>>;
  onSaved?: (store: StoreProfile) => void;
  setProfileTab: Dispatch<SetStateAction<"details" | "areas">>;
  setPendingSave: Dispatch<SetStateAction<PendingStoreSave | null>>;
  setFeeDialogOpen: Dispatch<SetStateAction<boolean>>;
  setAreaRemovalWarning: Dispatch<
    SetStateAction<{ areas: StoreArea[]; productCount: number } | null>
  >;
  renewingListing: boolean;
  pendingSave: PendingStoreSave | null;
  setRenewingListing: Dispatch<SetStateAction<boolean>>;
}

export default function useStoreProfileActions(
  options: StoreProfileActionOptions,
) {
  const fail = (message: string) => {
    options.setError(message);
    failValidation(message);
  };
  const actionContext = {
    ...options,
    fail,
    isUnchangedLegacyLocation,
    formatFeeDate,
  };
  const persistStore = (
    areaSlugs: string[],
    saveAreas: boolean,
    publicationFee: PaidStoreFee | undefined,
  ) =>
    persistStoreProfile({
      ...actionContext,
      areaSlugs,
      saveAreas,
      publicationFee,
    });
  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) =>
    submitStoreProfile(event, { ...actionContext, persistStore });
  const handleSaveAreas = () =>
    saveStoreProfileAreas({ ...actionContext, persistStore });
  const handlePublicationPaid = (fee: HeldFee) => {
    if (!fee.intentId) {
      return Promise.reject(
        new Error(
          i18n.t(
            "merchant.useStoreProfileActions.paymentConfirmationIsMissingIts",
          ),
        ),
      );
    }
    return handlePaidStorePublication(
      { intentId: fee.intentId, txSignature: fee.txSignature },
      { ...actionContext, persistStore },
    );
  };
  const openRenewal = () => {
    options.setError(null);
    options.setSuccess(null);
    options.setRenewingListing(true);
    options.setFeeDialogOpen(true);
  };

  return { handleSubmit, handleSaveAreas, handlePublicationPaid, openRenewal };
}
