import type { StoreProfile } from "../../api/storeProfileApi";
import type { Area } from "../../api/marketplaceApi";
import type { StoreProfileDraft } from "./useStoreProfileDraft";

export type StoreArea = Area;
export type AreaId = string | number | null | undefined;
/** The parts of a listed product that tie it to areas. */
export interface ProductAreaRefs {
  areaId?: AreaId;
  categories?: Array<{ areaId?: AreaId }>;
}
export interface PaidStoreFee {
  intentId: string;
  txSignature?: string;
}
export interface PendingStoreSave {
  areaSlugs: string[];
  saveAreas: boolean;
}

/** Everything the profile page hands to the save/submit actions. */
export interface StoreProfileActionContext {
  areas: StoreArea[];
  form: StoreProfileDraft;
  store: StoreProfile | null;
  tenantSlug: string | undefined;
  savedAreaSlugs: string[];
  products: ProductAreaRefs[];
  needsPublicationFee: boolean;
  setSaving: (value: boolean) => void;
  setSavingAreas: (value: boolean) => void;
  setSavedAreaSlugs: (value: string[]) => void;
  setError: (value: string | null) => void;
  setSuccess: (value: string | null) => void;
  updateProfileCache: (
    store: StoreProfile,
    options?: { areasOnly?: boolean },
  ) => void;
  setStore: (store: StoreProfile) => void;
  setShareToken: (token: string | null) => void;
  onSaved?: (store: StoreProfile) => void;
  fail: (message: string) => void;
  setProfileTab: (tab: "details" | "areas") => void;
  isUnchangedLegacyLocation: (
    store: StoreProfile | null,
    form: StoreProfileDraft,
  ) => boolean;
  setPendingSave: (value: PendingStoreSave | null) => void;
  setFeeDialogOpen: (value: boolean) => void;
  setAreaRemovalWarning: (value: {
    areas: StoreArea[];
    productCount: number;
  }) => void;
  renewingListing: boolean;
  pendingSave: PendingStoreSave | null;
  formatFeeDate: (date: string | null | undefined) => string;
}

export type PersistStore = (
  areaSlugs: string[],
  saveAreas: boolean,
  publicationFee: PaidStoreFee | undefined,
) => Promise<void>;

export interface PersistStoreOptions extends StoreProfileActionContext {
  areaSlugs: string[];
  saveAreas: boolean;
  publicationFee: PaidStoreFee | undefined;
}
