// @ts-nocheck
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import CloseIcon from "@mui/icons-material/Close";
import SharedDialog from "../SharedDialog/SharedDialog";
import useBackButton from "../../hooks/useBackButton";
import { fetchAreas, fetchStores } from "../../api/marketplaceApi";
import { detectCountry } from "../../lib/detectCountry";
import {
  loadCityMapPoints,
  SUPPORTED_COUNTRIES,
} from "../../lib/deliveryLocations";
import { normalizeCity, pointsForCity, positionForCity } from "./storeMapUtils";
import {
  StoreMapCanvas,
  StoreMapDirectory,
  StoreMapError,
  StoreMapToolbar,
} from "./StoreMapPresentation";
import "./StoreMap.scss";

// Keep map data and query lifetime in this coordinator; the presentation
// components only receive the filtered groups and user actions.
export default function StoreMapDialog({ open, onClose }) {
  const location = useLocation();
  const previousLocationKey = useRef(location.key);
  const [country, setCountry] = useState("");
  const [areaSlug, setAreaSlug] = useState("all");
  const [selectedCity, setSelectedCity] = useState("");
  const [areaMenuOpen, setAreaMenuOpen] = useState(false);
  const countryChosenRef = useRef(false);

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

  useEffect(() => {
    let cancelled = false;
    detectCountry().then((detectedCountry) => {
      if (!cancelled && !countryChosenRef.current) {
        const normalized = String(detectedCountry || "ke").toUpperCase();
        setCountry(
          SUPPORTED_COUNTRIES.includes(normalized) ? normalized : "KE",
        );
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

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
    ? "Store locations could not be loaded. Please try again."
    : cityPointsQuery.isError
      ? "City positions could not be loaded. Your city directory is still available."
      : "";
  const cityPoints = useMemo(
    () => cityPointsQuery.data || [],
    [cityPointsQuery.data],
  );
  const stores = useMemo(
    () =>
      (storesQuery.data || []).filter(
        (store) =>
          store.isPublic !== false &&
          (!store.status || store.status === "APPROVED") &&
          String(store.locationCountry || store.country || "").toUpperCase() ===
            country &&
          Boolean(store.locationCity || store.city),
      ),
    [storesQuery.data, country],
  );
  const cityGroups = useMemo(() => {
    const grouped = new Map();
    stores.forEach((store) => {
      const city = String(store.locationCity || store.city || "").trim();
      if (!city) return;
      const unique = store.locationRegion
        ? null
        : pointsForCity(city, "", cityPoints);
      const regionCode =
        store.locationRegion ||
        (unique?.length === 1 ? unique[0].regionCode || "" : "");
      const key = `${normalizeCity(city)}:${regionCode}`;
      const group = grouped.get(key) || { name: city, regionCode, stores: [] };
      group.stores.push(store);
      grouped.set(key, group);
    });
    return [...grouped.values()]
      .map(({ name, regionCode, stores: cityStores }) => {
        const point = positionForCity(name, regionCode, cityPoints);
        return {
          name,
          regionCode,
          regionName: point?.regionName || "",
          key: `${normalizeCity(name)}:${regionCode}`,
          stores: cityStores.sort((a, b) => a.name.localeCompare(b.name)),
          point,
        };
      })
      .sort(
        (a, b) =>
          a.name.localeCompare(b.name) ||
          a.regionName.localeCompare(b.regionName),
      );
  }, [cityPoints, stores]);
  const activeGroup = cityGroups.find(({ key }) => key === selectedCity);
  const bounds = useMemo(() => {
    const located = cityGroups.map(({ point }) => point).filter(Boolean);
    if (!located.length) return null;
    return {
      minLatitude: Math.min(...located.map((point) => point.latitude)) - 0.08,
      maxLatitude: Math.max(...located.map((point) => point.latitude)) + 0.08,
      minLongitude: Math.min(...located.map((point) => point.longitude)) - 0.08,
      maxLongitude: Math.max(...located.map((point) => point.longitude)) + 0.08,
    };
  }, [cityGroups]);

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
            WRHSE MARKETPLACE
          </span>
          <h2 id="store-map-title">Find stores around you</h2>
        </div>
        <button type="button" aria-label="Close store map" onClick={onClose}>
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
