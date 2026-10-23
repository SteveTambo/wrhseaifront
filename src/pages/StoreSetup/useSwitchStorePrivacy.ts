import type { Dispatch, SetStateAction } from "react";
import i18n from "../../i18n";
import "../../i18n/lazy";
import { setMyStoreProfile } from "../../api/storeProfileApi";
import type { StoreProfile } from "../../api/storeProfileApi";
import { STORE_SAVED_EVENT } from "./StoreReviewStatus";
import { getStoreShippingCountry } from "./storeProfileHelpers";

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
        country: getStoreShippingCountry(myStore),
        locationCountry: myStore.locationCountry || "",
        locationCity: myStore.locationCity || "",
        locationRegion: myStore.locationRegion || "",
        isPublic: false,
        acceptsDonations: myStore.acceptsDonations || false,
        donationReason: myStore.donationReason || "",
      });
      if (saved?.isPublic !== false) {
        throw new Error(
          i18n.t("merchant.useSwitchStorePrivacy.theServerDidNotSave"),
        );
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
