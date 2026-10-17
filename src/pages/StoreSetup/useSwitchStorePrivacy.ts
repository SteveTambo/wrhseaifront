import type { Dispatch, SetStateAction } from "react";
import { setMyStoreProfile } from "../../api/storeProfileApi";
import type { StoreProfile } from "../../api/storeProfileApi";
import { STORE_SAVED_EVENT } from "./StoreReviewStatus";

interface Options {
  myStore: StoreProfile | null;
  setMyStore: Dispatch<SetStateAction<StoreProfile | null>>;
  switchingPrivate: boolean;
  setSwitchingPrivate: Dispatch<SetStateAction<boolean>>;
  setSwitchPrivateError: Dispatch<SetStateAction<string | null>>;
}

export default function useSwitchStorePrivacy({
  myStore,
  setMyStore,
  switchingPrivate,
  setSwitchingPrivate,
  setSwitchPrivateError,
}: Options) {
  return async function handleSwitchBackToPrivate() {
    if (!myStore || switchingPrivate) return;
    setSwitchingPrivate(true);
    setSwitchPrivateError(null);
    try {
      const areaSlugs = myStore.areas?.length
        ? myStore.areas.flatMap((area) =>
            typeof area.slug === "string" ? [area.slug] : [],
          )
        : myStore.area?.slug
          ? [myStore.area.slug]
          : [];
      const saved = await setMyStoreProfile({
        name: myStore.name || "",
        description: myStore.description || "",
        logoUrl: myStore.logoUrl || "",
        bannerUrl: myStore.bannerUrl || "",
        areaSlugs,
        shippingScope: myStore.shippingScope || "LOCAL",
        country: myStore.country || "",
        locationCountry: myStore.locationCountry || "",
        locationCity: myStore.locationCity || "",
        locationRegion: myStore.locationRegion || "",
        isPublic: false,
        acceptsDonations: myStore.acceptsDonations || false,
        donationReason: myStore.donationReason || "",
      });
      if (saved?.isPublic !== false) {
        throw new Error("The server did not save the store as private.");
      }
      setMyStore(saved);
      window.dispatchEvent(
        new CustomEvent(STORE_SAVED_EVENT, { detail: saved }),
      );
    } catch (error) {
      const responseMessage =
        typeof error === "object" && error !== null && "response" in error
          ? (error as { response?: { data?: { message?: string } } }).response
              ?.data?.message
          : undefined;
      setSwitchPrivateError(
        responseMessage ||
          (error instanceof Error ? error.message : undefined) ||
          "Could not switch the store to private. Please try again.",
      );
    } finally {
      setSwitchingPrivate(false);
    }
  };
}
