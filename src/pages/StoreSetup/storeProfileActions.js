import {
  renewStorePublication,
  setMyStoreProfile,
} from "../../api/storeProfileApi";
import { createCategory, fetchMyCategories } from "../../api/storeApi";
import { STORE_SAVED_EVENT, reviewStateOf } from "./StoreReviewStatus";

/** @param {any} options */
export async function persistStoreProfile(options) {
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
      areaSlugs,
      publicationFeeIntentId: publicationFee?.intentId,
      publicationFeeTxSignature: publicationFee?.txSignature,
    });
    if (publicationFee && reviewStateOf(saved) === "rejected") {
      throw new Error(
        "Payment was verified, but the store was not reopened. Contact support with your transaction signature.",
      );
    }
    if (saveAreas) {
      setSavedAreaSlugs(areaSlugs);
      if (areaSlugs.includes("cinema") && tenantSlug) {
        try {
          const existing = await fetchMyCategories();
          for (const [slug, titles] of [
            ["cinema", ["Screenings"]],
            ["food", ["Snacks", "Drinks"]],
          ]) {
            const area = areas.find(
              (/** @type {any} */ item) => item.slug === slug,
            );
            if (!area || !areaSlugs.includes(slug)) continue;
            for (const title of titles) {
              if (
                !existing.some(
                  (/** @type {any} */ category) =>
                    category.title.trim().toLowerCase() ===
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
            "Areas were saved, but Cinema categories could not be created. Add them from Categories.",
          );
        }
      }
      const eventsArea = areas.find(
        (/** @type {any} */ area) => area.slug === "events",
      );
      if (eventsArea && areaSlugs.includes("events") && tenantSlug) {
        try {
          const categories = await fetchMyCategories();
          const hasTicketsCategory = categories.some(
            (/** @type {any} */ category) =>
              category.title.trim().toLowerCase() === "tickets" &&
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
          setError(
            "Areas were saved, but the Tickets category could not be created. Add it from Categories and try again.",
          );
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
            areas: areas.filter((/** @type {any} */ area) =>
              areaSlugs.includes(area.slug),
            ),
          }
        : saved;
    updateProfileCache(savedWithAreas);
    setStore(savedWithAreas);
    setShareToken(saved.shareToken || null);
    setSuccess(
      reviewStateOf(saved) === "pending" && !wasPending
        ? "Saved. Your store has been sent for review. Its status is shown above."
        : publicationFee && reviewStateOf(saved) === "approved"
          ? "Payment confirmed. Your store is back on the marketplace."
          : saveAreas
            ? "Areas saved."
            : "Store information saved.",
    );
    onSaved?.(savedWithAreas);
    window.dispatchEvent(
      new CustomEvent(STORE_SAVED_EVENT, { detail: savedWithAreas }),
    );
  } catch (caught) {
    const error = /** @type {any} */ (caught);
    setError(
      error?.response?.data?.message ||
        (saveAreas
          ? "Could not save your areas."
          : "Could not save your store profile."),
    );
    // Retain the paid intent so the user can retry saving without paying again.
    if (publicationFee) throw error;
  } finally {
    if (saveAreas) setSavingAreas(false);
    else setSaving(false);
  }
}

/** @param {import("react").FormEvent} event @param {any} options */
export async function submitStoreProfile(event, options) {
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
      form.areaSlugs.some(
        (/** @type {string} */ slug) => !savedAreaSlugs.includes(slug),
      ));
  if (areasChanged) {
    fail(
      'Your area changes aren\'t saved yet. Use "Save areas" on the Areas tab first.',
    );
    setProfileTab("areas");
    return;
  }
  if (!form.name.trim()) {
    fail("Please enter a store name.");
    setProfileTab("details");
    return;
  }
  if (areaSlugsToSave.length === 0) {
    fail("Please choose at least one area.");
    return;
  }
  if (form.shippingScope === "LOCAL" && !form.country) {
    fail("Please select a country for local shipping.");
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
    fail(
      "Choose a location country, region, and city, or leave the location blank.",
    );
    setProfileTab("areas");
    return;
  }
  if (form.acceptsDonations && !form.donationReason) {
    fail("Please choose why you are asking for donations.");
    return;
  }
  if (needsPublicationFee) {
    setPendingSave({ areaSlugs: areaSlugsToSave, saveAreas: false });
    setFeeDialogOpen(true);
    return;
  }
  await persistStore(areaSlugsToSave, false, undefined);
}

/** @param {any} options */
export async function saveStoreProfileAreas(options) {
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
    fail("Please choose at least one area.");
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
    fail(
      "Choose a location country, region, and city, or leave the location blank.",
    );
    return;
  }
  const removedAreas = areas.filter(
    (/** @type {any} */ area) =>
      savedAreaSlugs.includes(area.slug) && !form.areaSlugs.includes(area.slug),
  );
  const inRemovedArea = (/** @type {any} */ areaId) =>
    areaId != null &&
    removedAreas.some(
      (/** @type {any} */ area) => Number(areaId) === Number(area.id),
    );
  const affectedProducts = products.filter((/** @type {any} */ product) =>
    product.categories?.length
      ? product.categories.some((/** @type {any} */ category) =>
          inRemovedArea(category.areaId),
        )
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

/** @param {any} publicationFee @param {any} options */
export async function handlePaidStorePublication(publicationFee, options) {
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
      `Payment confirmed. Your public listing is paid until ${formatFeeDate(saved.publicationFeePaidUntil)}.`,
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
