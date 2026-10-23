import { useReducer } from "react";
import type { StoreProfile } from "../../api/storeProfileApi";
import { getStoreShippingCountry } from "./storeProfileHelpers";

export const initialStoreProfileForm = {
  name: "",
  description: "",
  logoUrl: "",
  bannerUrl: "",
  areaSlugs: [] as string[],
  shippingScope: "LOCAL",
  country: "",
  locationCountry: "",
  locationCity: "",
  locationRegion: "",
  isPublic: false,
  acceptsDonations: false,
  donationReason: "",
};

export type StoreProfileDraft = typeof initialStoreProfileForm;
export type StoreProfileAction =
  | { type: "replace"; form: StoreProfileDraft }
  | {
      type: "store-saved";
      store: StoreProfile;
      areaSlugs: string[];
    }
  // The Areas tab saved only the areas: other fields keep their unsaved edits.
  | { type: "areas-saved"; areaSlugs: string[] }
  | { type: "field"; field: keyof StoreProfileDraft; value: unknown }
  | { type: "location-country"; value: string }
  | { type: "location-region"; value: string }
  | { type: "location-city"; city: string; region?: string | null }
  | { type: "area-slugs"; value: string[] }
  | { type: "shipping-scope"; value: string }
  | { type: "visibility"; value: "public" | "private" }
  | { type: "donations"; value: "enabled" | "disabled" };

function storeProfileFormReducer(
  state: StoreProfileDraft,
  action: StoreProfileAction,
): StoreProfileDraft {
  switch (action.type) {
    case "replace":
      return action.form;
    case "store-saved":
      return {
        ...state,
        name: action.store.name || state.name,
        description: action.store.description || "",
        logoUrl: action.store.logoUrl || "",
        bannerUrl: action.store.bannerUrl || "",
        areaSlugs: action.areaSlugs,
        shippingScope: action.store.shippingScope || state.shippingScope,
        country: getStoreShippingCountry(action.store),
        locationCountry: action.store.locationCountry || "",
        locationCity: action.store.locationCity || "",
        locationRegion: action.store.locationRegion || "",
        isPublic: action.store.isPublic !== false,
        acceptsDonations: action.store.acceptsDonations || false,
        donationReason: action.store.donationReason || "",
      };
    case "areas-saved":
      return { ...state, areaSlugs: action.areaSlugs };
    case "field":
      return { ...state, [action.field]: action.value } as StoreProfileDraft;
    case "location-country":
      return {
        ...state,
        locationCountry: action.value,
        locationCity: "",
        locationRegion: "",
      };
    case "location-region":
      return { ...state, locationRegion: action.value, locationCity: "" };
    case "location-city":
      return {
        ...state,
        locationCity: action.city,
        ...(action.region ? { locationRegion: action.region } : {}),
      };
    case "area-slugs":
      return { ...state, areaSlugs: action.value };
    case "shipping-scope":
      return {
        ...state,
        shippingScope: action.value,
        country: action.value === "GLOBAL" ? "" : state.country,
      };
    case "visibility":
      return { ...state, isPublic: action.value === "public" };
    case "donations":
      return {
        ...state,
        acceptsDonations: action.value === "enabled",
        donationReason: action.value === "enabled" ? state.donationReason : "",
      };
  }
  return state;
}

export default function useStoreProfileDraft() {
  return useReducer(storeProfileFormReducer, initialStoreProfileForm);
}
