import React, { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "../../i18n";
import { useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import CloseIcon from "@mui/icons-material/Close";
import SharedDialog from "../SharedDialog/SharedDialog";
import useBackButton from "../../hooks/useBackButton";
import { fetchAreas, fetchStores } from "../../api/marketplaceApi";
import {
  loadCityMapPoints,
  SUPPORTED_COUNTRIES,
} from "../../lib/deliveryLocations";
import { boundsForCityGroups, groupStoresByCity } from "./storeMapData";
import { useStoreMapCountry } from "./useStoreMapCountry";
import {
  StoreMapCanvas,
  StoreMapDirectory,
  StoreMapError,
  StoreMapToolbar,
} from "./StoreMapPresentation";
import "./StoreMap.scss";

function useStoreMapData(
  storeResults: Awaited<ReturnType<typeof fetchStores>> | undefined,
  pointResults: Awaited<ReturnType<typeof loadCityMapPoints>> | undefined,
  country: string,
) {
  const cityPoints = useMemo(() => pointResults || [], [pointResults]);
  const stores = useMemo(
    () =>
      (storeResults || []).filter(
        (store) =>
          store.isPublic !== false &&
          (!store.status || store.status === "APPROVED") &&
          String(store.locationCountry || store.country || "").toUpperCase() ===
            country &&
          Boolean(store.locationCity || store.city),
      ),
    [storeResults, country],
  );
  const cityGroups = useMemo(
    () => groupStoresByCity(stores, cityPoints),
    [cityPoints, stores],
  );
  const bounds = useMemo(() => boundsForCityGroups(cityGroups), [cityGroups]);

  return { cityGroups, stores, bounds };
}

// Keep map data and query lifetime in this coordinator; the presentation
// components only receive the filtered groups and user actions.
export default function StoreMapDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const location = useLocation();
  const previousLocationKey = useRef(location.key);
  const { country, setCountry, countryChosenRef } = useStoreMapCountry();
  const [areaSlug, setAreaSlug] = useState("all");
  const [selectedCity, setSelectedCity] = useState("");
  const [areaMenuOpen, setAreaMenuOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    setAreaSlug("all");
    setSelectedCity("");
    setAreaMenuOpen(false);
  }, [open]);

  useEffect(() => {
    if (previousLocationKey.current !== location.key) {
      previousLocationKey.current = location.key;
      if (open) onClose();
    }
  }, [location.key, onClose, open]);

  const areasQuery = useQuery({
    queryKey: ["areas"],
    queryFn: fetchAreas,
    staleTime: 5 * 60 * 1000,
    enabled: open,
  });
  const areas = areasQuery.data || [];
  const storeParams = {
    ...(areaSlug !== "all" ? { areaSlug } : {}),
    buyerCountry: country,
  };
  const storesQuery = useQuery({
    queryKey: ["stores", storeParams],
    queryFn: () => fetchStores(storeParams),
    enabled: open && Boolean(country),
    staleTime: 60_000,
  });
  const cityPointsQuery = useQuery({
    queryKey: ["city-map-points", country],
    queryFn: () =>
      SUPPORTED_COUNTRIES.includes(country) ? loadCityMapPoints(country) : [],
    enabled: open && Boolean(country),
    retry: false,
    staleTime: Infinity,
  });

  const loading = storesQuery.isPending || cityPointsQuery.isPending;
  const error = storesQuery.isError
    ? t("storeMap.storesLoadFailed")
    : cityPointsQuery.isError
      ? t("storeMap.positionsLoadFailed")
      : "";
  const { cityGroups, stores, bounds } = useStoreMapData(
    storesQuery.data,
    cityPointsQuery.data,
    country,
  );
  const activeGroup = cityGroups.find(({ key }) => key === selectedCity);

  useBackButton(areaMenuOpen, () => setAreaMenuOpen(false));

  return (
    <SharedDialog
      open={open}
      onClose={onClose}
      maxWidth="xl"
      fullWidth
      aria-labelledby="store-map-title"
      PaperProps={{ className: "storeMapDialog" }}
    >
      <div className="storeMapHeader">
        <div>
          <span className="storeMapEyebrow">
            <span className="storeMapStatusDot" aria-hidden="true" />
            {t("storeMap.eyebrow")}
          </span>
          <h2 id="store-map-title">{t("storeMap.title")}</h2>
        </div>
        <button
          type="button"
          aria-label={t("storeMap.close")}
          onClick={onClose}
        >
          <CloseIcon />
        </button>
      </div>
      <StoreMapToolbar
        areas={areas}
        areaSlug={areaSlug}
        setAreaSlug={(slug) => {
          setAreaSlug(slug);
          setSelectedCity("");
        }}
        country={country}
        setCountry={(value) => {
          setCountry(value);
          setAreaSlug("all");
          setSelectedCity("");
        }}
        countryChosenRef={countryChosenRef}
        cityCount={cityGroups.length}
        storeCount={stores.length}
        areaMenuOpen={areaMenuOpen}
        setAreaMenuOpen={setAreaMenuOpen}
      />
      <StoreMapError
        error={error}
        storesError={storesQuery.isError}
        cityPointsError={cityPointsQuery.isError}
        retryStores={storesQuery.refetch}
        retryCityPoints={cityPointsQuery.refetch}
      />
      <div className="storeMapBody">
        <StoreMapCanvas
          country={country}
          cityGroups={cityGroups}
          bounds={bounds}
          loading={loading}
          storesError={storesQuery.isError}
          selectedCity={selectedCity}
          setSelectedCity={setSelectedCity}
        />
        <StoreMapDirectory
          activeGroup={activeGroup}
          cityGroups={cityGroups}
          setSelectedCity={setSelectedCity}
          onClose={onClose}
        />
      </div>
    </SharedDialog>
  );
}
