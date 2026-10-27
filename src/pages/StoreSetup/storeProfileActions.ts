import {
  renewStorePublication,
  setMyStoreProfile,
} from "../../api/storeProfileApi";
import i18n from "../../i18n";
import "../../i18n/lazy";
import { createCategory, fetchMyCategories } from "../../api/storeApi";
import { STORE_SAVED_EVENT, reviewStateOf } from "./StoreReviewStatus";
import { asApiError } from "../../lib/apiErrorMessage";
import type { FormEvent } from "react";
import { getStoreShippingCountry } from "./storeProfileHelpers";
import type {
  AreaId,
  PaidStoreFee,
  PersistStore,
  PersistStoreOptions,
  StoreProfileActionContext,
} from "./storeProfileActionTypes";

export type {
  PaidStoreFee,
  PendingStoreSave,
  StoreArea,
  StoreProfileActionContext,
} from "./storeProfileActionTypes";

export async function persistStoreProfile(options: PersistStoreOptions) {
  const {
    areaSlugs,
    saveAreas,
    publicationFee,
    setSaving,
    setSavingAreas,
    form,
    store,
    areas,
    tenantSlug,
    setSavedAreaSlugs,
    setError,
    updateProfileCache,
    setStore,
    setShareToken,
    setSuccess,
    onSaved,
  } = options;
  if (saveAreas) setSavingAreas(true);
  else setSaving(true);
  try {
    // The Areas tab has its own save button. Use persisted profile values for
    // every other field so an unrelated draft cannot be saved by it.
    const profileToSave =
      saveAreas && store
        ? {
            ...form,
            name: store.name || "",
            description: store.description || "",
            logoUrl: store.logoUrl || "",
            bannerUrl: store.bannerUrl || "",
            shippingScope: store.shippingScope || "LOCAL",
            country: store.country || "",
            isPublic: store.isPublic !== false,
            acceptsDonations: store.acceptsDonations || false,
            donationReason: store.donationReason || "",
          }
        : form;
    const saved = await setMyStoreProfile({
      ...profileToSave,
      country: getStoreShippingCountry(profileToSave),
      areaSlugs,
      publicationFeeIntentId: publicationFee?.intentId,
      publicationFeeTxSignature: publicationFee?.txSignature,
    });
    if (publicationFee && reviewStateOf(saved) === "rejected") {
      throw new Error(
        i18n.t("merchant.storeProfileActions.paymentWasVerifiedButThe"),
      );
    }
    if (saveAreas) {
      setSavedAreaSlugs(areaSlugs);
      if (areaSlugs.includes("cinema") && tenantSlug) {
        try {
          const existing = await fetchMyCategories();
          const defaultCategories: Array<[string, string[]]> = [
            ["cinema", ["Screenings"]],
            ["food", ["Snacks", "Drinks"]],
          ];
          for (const [slug, titles] of defaultCategories) {
            const area = areas.find((item) => item.slug === slug);
            if (!area || !areaSlugs.includes(slug)) continue;
            for (const title of titles) {
              if (
                !existing.some(
                  (category) =>
                    (category.title ?? "").trim().toLowerCase() ===
                      title.toLowerCase() &&
                    Number(category.areaId) === Number(area.id),
                )
              )
                await createCategory(
                  { title, areaId: area.id },
                  `cinema-default:${tenantSlug}:${area.id}:${title}`,
                );
            }
          }
        } catch {
          setError(
            i18n.t("merchant.storeProfileActions.areasWereSavedButCinema"),
          );
        }
      }
      const eventsArea = areas.find((area) => area.slug === "events");
      if (eventsArea && areaSlugs.includes("events") && tenantSlug) {
        try {
          const categories = await fetchMyCategories();
          const hasTicketsCategory = categories.some(
            (category) =>
              (category.title ?? "").trim().toLowerCase() === "tickets" &&
              Number(category.areaId) === Number(eventsArea.id),
          );
          if (!hasTicketsCategory) {
            await createCategory(
              { title: "Tickets", areaId: eventsArea.id },
              crypto.randomUUID(),
            );
          }
        } catch {
          // The profile save already succeeded; report optional setup separately.
          setError(i18n.t("merchant.storeProfileActions.areasWereSavedButThe"));
        }
      }
    }
    const wasPending = reviewStateOf(store) === "pending";
    // Some API deployments still return only the primary area after a
    // multi-area write. Keep the confirmed selection until the next profile read.
    const savedWithAreas =
      saveAreas && !saved.areas?.length
        ? {
            ...saved,
            areas: areas.filter((area) => areaSlugs.includes(area.slug)),
          }
        : saved;
    updateProfileCache(savedWithAreas, { areasOnly: saveAreas === true });
    setStore(savedWithAreas);
    setShareToken((saved.shareToken as string | undefined) || null);
    setSuccess(
      reviewStateOf(saved) === "pending" && !wasPending
        ? i18n.t("merchant.storeProfileActions.savedYourStoreHasBeen")
        : publicationFee && reviewStateOf(saved) === "approved"
          ? i18n.t("merchant.storeProfileActions.paymentConfirmedYourStoreIs")
          : saveAreas
            ? i18n.t("merchant.storeProfileActions.areasSaved")
            : i18n.t("merchant.storeProfileActions.storeInformationSaved"),
    );
    onSaved?.(savedWithAreas);
    window.dispatchEvent(
      Object.assign(
        new CustomEvent(STORE_SAVED_EVENT, { detail: savedWithAreas }),
        { areasOnly: saveAreas === true },
      ),
    );
  } catch (caught) {
    const error = asApiError(caught);
    setError(
      error?.response?.data?.message ||
        (saveAreas
          ? i18n.t("merchant.storeProfileActions.couldNotSaveYourAreas")
          : i18n.t("merchant.storeProfileActions.couldNotSaveYourStore")),
    );
    // Retain the paid intent so the user can retry saving without paying again.
    if (publicationFee) throw error;
  } finally {
    if (saveAreas) setSavingAreas(false);
    else setSaving(false);
  }
}

export async function submitStoreProfile(
  event: FormEvent,
  options: StoreProfileActionContext & { persistStore: PersistStore },
) {
  const {
    store,
    savedAreaSlugs,
    form,
    fail,
    setProfileTab,
    isUnchangedLegacyLocation,
    needsPublicationFee,
    setPendingSave,
    setFeeDialogOpen,
    persistStore,
    setError,
    setSuccess,
  } = options;
  event.preventDefault();
  setError(null);
  setSuccess(null);
  if (reviewStateOf(store) === "pending") return;
  const areaSlugsToSave = store ? savedAreaSlugs : form.areaSlugs;
  const areasChanged =
    store &&
    (form.areaSlugs.length !== savedAreaSlugs.length ||
      form.areaSlugs.some((slug: string) => !savedAreaSlugs.includes(slug)));
  if (areasChanged) {
    fail(i18n.t("merchant.storeProfileActions.saveAreaChangesFirst"));
    setProfileTab("areas");
    return;
  }
  if (!form.name.trim()) {
    fail(i18n.t("merchant.storeProfileActions.enterStoreName"));
    setProfileTab("details");
    return;
  }
  if (areaSlugsToSave.length === 0) {
    fail(i18n.t("merchant.storeProfileActions.chooseAtLeastOneArea"));
    return;
  }
  if (form.shippingScope === "LOCAL" && !getStoreShippingCountry(form)) {
    fail(i18n.t("merchant.storeProfileActions.selectLocalShippingCountry"));
    return;
  }
  const hasLocation = Boolean(
    form.locationCountry || form.locationRegion || form.locationCity.trim(),
  );
  if (
    hasLocation &&
    !(
      form.locationCountry &&
      form.locationRegion &&
      form.locationCity.trim()
    ) &&
    !isUnchangedLegacyLocation(store, form)
  ) {
    fail(i18n.t("merchant.storeProfileActions.completeOrClearLocation"));
    setProfileTab("areas");
    return;
  }
  if (form.acceptsDonations && !form.donationReason) {
    fail(i18n.t("merchant.storeProfileActions.chooseDonationReason"));
    return;
  }
  if (needsPublicationFee) {
    setPendingSave({ areaSlugs: areaSlugsToSave, saveAreas: false });
    setFeeDialogOpen(true);
    return;
  }
  await persistStore(areaSlugsToSave, false, undefined);
}

export async function saveStoreProfileAreas(
  options: StoreProfileActionContext & { persistStore: PersistStore },
) {
  const {
    form,
    fail,
    store,
    areas,
    savedAreaSlugs,
    products,
    setAreaRemovalWarning,
    isUnchangedLegacyLocation,
    needsPublicationFee,
    setPendingSave,
    setFeeDialogOpen,
    persistStore,
    setError,
    setSuccess,
  } = options;
  setError(null);
  setSuccess(null);
  if (form.areaSlugs.length === 0) {
    fail(i18n.t("merchant.storeProfileActions.chooseAtLeastOneArea"));
    return;
  }
  const hasLocation = Boolean(
    form.locationCountry || form.locationRegion || form.locationCity.trim(),
  );
  if (
    hasLocation &&
    !(
      form.locationCountry &&
      form.locationRegion &&
      form.locationCity.trim()
    ) &&
    !isUnchangedLegacyLocation(store, form)
  ) {
    fail(i18n.t("merchant.storeProfileActions.completeOrClearLocation"));
    return;
  }
  const removedAreas = areas.filter(
    (area) =>
      savedAreaSlugs.includes(area.slug) && !form.areaSlugs.includes(area.slug),
  );
  const inRemovedArea = (areaId: AreaId) =>
    areaId != null &&
    removedAreas.some((area) => Number(areaId) === Number(area.id));
  const affectedProducts = products.filter((product) =>
    product.categories?.length
      ? product.categories.some((category) => inRemovedArea(category.areaId))
      : inRemovedArea(product.areaId),
  );
  if (affectedProducts.length > 0) {
    setAreaRemovalWarning({
      areas: removedAreas,
      productCount: affectedProducts.length,
    });
    return;
  }
  if (needsPublicationFee) {
    setPendingSave({ areaSlugs: form.areaSlugs, saveAreas: true });
    setFeeDialogOpen(true);
    return;
  }
  await persistStore(form.areaSlugs, true, undefined);
}

export async function handlePaidStorePublication(
  publicationFee: PaidStoreFee,
  options: StoreProfileActionContext & { persistStore: PersistStore },
) {
  const {
    renewingListing,
    updateProfileCache,
    setStore,
    setSuccess,
    pendingSave,
    persistStore,
    setPendingSave,
    formatFeeDate,
  } = options;
  if (renewingListing) {
    const saved = await renewStorePublication(publicationFee);
    updateProfileCache(saved);
    setStore(saved);
    setSuccess(
      i18n.t("merchantMsg.paidUntil", {
        date: formatFeeDate(saved.publicationFeePaidUntil),
      }),
    );
    window.dispatchEvent(new CustomEvent(STORE_SAVED_EVENT, { detail: saved }));
    return;
  }
  if (pendingSave) {
    await persistStore(
      pendingSave.areaSlugs,
      pendingSave.saveAreas,
      publicationFee,
    );
    setPendingSave(null);
  }
}
