// @ts-nocheck
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Alert,
  Button,
  CircularProgress,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import MapOutlinedIcon from "@mui/icons-material/MapOutlined";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import SharedDialog from "../SharedDialog/SharedDialog";
import useBackButton from "../../hooks/useBackButton";
import { fetchAreas, fetchStores } from "../../api/marketplaceApi";
import { detectCountry } from "../../lib/detectCountry";
import {
  getCountryName,
  loadCityMapPoints,
  SUPPORTED_COUNTRIES,
} from "../../lib/deliveryLocations";
import "./StoreMap.scss";

const normalizeCity = (city) =>
  String(city || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase()
    .trim()
    .replace(/\s+/g, " ");

const normalizeCityFallback = (city) =>
  normalizeCity(city).replace(/[^a-z0-9]+/g, "");

function pointsForCity(cityName, regionCode, cityPoints) {
  const matches = cityPoints.filter((point) => {
    if (regionCode && point.regionCode !== regionCode) return false;
    return normalizeCity(point.name) === normalizeCity(cityName);
  });
  if (matches.length) return matches;
  return cityPoints.filter((point) => {
    if (regionCode && point.regionCode !== regionCode) return false;
    return (
      normalizeCityFallback(point.name) === normalizeCityFallback(cityName)
    );
  });
}

function positionForCity(cityName, regionCode, cityPoints) {
  const matches = pointsForCity(cityName, regionCode, cityPoints);
  if (matches.length !== 1) return null;
  const city = matches[0];
  const latitude = Number(city.latitude);
  const longitude = Number(city.longitude);
  return Number.isFinite(latitude) && Number.isFinite(longitude)
    ? {
        latitude,
        longitude,
        regionName: city.regionName,
        regionCode: city.regionCode,
      }
    : null;
}

function mapPosition(point, bounds) {
  const horizontalSpan = Math.max(
    bounds.maxLongitude - bounds.minLongitude,
    0.15,
  );
  const verticalSpan = Math.max(bounds.maxLatitude - bounds.minLatitude, 0.15);
  // Clamped in pixels too, so on a short phone canvas a marker's centred
  // label (up to 150px wide) stays inside, the marker clears the tags along
  // the top, and its label clears the caption along the bottom.
  const x =
    24 + ((point.longitude - bounds.minLongitude) / horizontalSpan) * 52;
  const y =
    30 + (1 - (point.latitude - bounds.minLatitude) / verticalSpan) * 40;
  return {
    left: `clamp(80px, ${x}%, calc(100% - 80px))`,
    top: `clamp(84px, ${y}%, calc(100% - 104px))`,
  };
}

// The map's dialog, loaded the first time the map opens (StoreMap.jsx) and
// kept mounted after that. Areas and stores come from the same cached
// queries as the Navbar and Area pages, so reopening the map, or switching
// back to an area already viewed, shows results at once and refreshes only
// once they're stale.
export default function StoreMapDialog({ open, onClose }) {
  const location = useLocation();
  const previousLocationKey = useRef(location.key);
  const [country, setCountry] = useState("");
  const [areaSlug, setAreaSlug] = useState("all");
  const [selectedCity, setSelectedCity] = useState("");
  const [areaMenuOpen, setAreaMenuOpen] = useState(false);
  const countryChosenRef = useRef(false);

  // Each opening starts from all areas and the city list.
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

  // Cached for a day in localStorage, so this is usually immediate.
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

  // Area filtering is optional; a failure leaves just "All areas".
  const areasQuery = useQuery({
    queryKey: ["areas"],
    queryFn: fetchAreas,
    staleTime: 5 * 60 * 1000,
    enabled: open,
  });
  const areas = areasQuery.data || [];

  // Same key shape as Area.jsx's store directory.
  const storeParams = {
    ...(areaSlug !== "all" ? { areaSlug } : {}),
    buyerCountry: country,
  };
  const storesQuery = useQuery({
    queryKey: ["stores", storeParams],
    queryFn: () => fetchStores(storeParams),
    enabled: open && Boolean(country),
    // Reopening within a minute reuses the list; after that it shows the
    // cached list and refreshes it in the background.
    staleTime: 60_000,
  });
  // Successful static files never go stale; failures remain retryable.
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
      // Stores saved before regions existed have none. Give them the region
      // their city uniquely resolves to, so they join that city's group
      // instead of a second marker drawn on top of it.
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
    <>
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

        <div className="storeMapToolbar">
          <FormControl size="small" className="storeMapAreaFilter">
            <InputLabel id="store-map-area-label">Area</InputLabel>
            <Select
              open={areaMenuOpen}
              onOpen={() => setAreaMenuOpen(true)}
              onClose={() => setAreaMenuOpen(false)}
              labelId="store-map-area-label"
              label="Area"
              value={areaSlug}
              MenuProps={{
                PaperProps: { className: "storeMapAreaMenu" },
                MenuListProps: { className: "storeMapAreaMenuList" },
              }}
              onChange={(event) => {
                setAreaSlug(event.target.value);
                setSelectedCity("");
                setAreaMenuOpen(false);
              }}
            >
              <MenuItem value="all">All areas</MenuItem>
              {areas.map((area) => (
                <MenuItem key={area.id} value={area.slug}>
                  {area.name}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          <FormControl size="small" className="storeMapAreaFilter">
            <InputLabel id="store-map-country-label">Country</InputLabel>
            <Select
              labelId="store-map-country-label"
              label="Country"
              value={country}
              onChange={(event) => {
                countryChosenRef.current = true;
                setCountry(event.target.value);
                setAreaSlug("all");
                setSelectedCity("");
              }}
            >
              {SUPPORTED_COUNTRIES.map((code) => (
                <MenuItem key={code} value={code}>
                  {getCountryName(code)}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          <span className="storeMapResultCount">
            <span className="storeMapStatusDot" aria-hidden="true" />
            {cityGroups.length} {cityGroups.length === 1 ? "city" : "cities"} ·{" "}
            {stores.length} {stores.length === 1 ? "store" : "stores"}
          </span>
        </div>

        {error && (
          <Alert severity="error" className="storeMapError">
            {error}
            {storesQuery.isError && (
              <Button
                size="small"
                color="inherit"
                onClick={() => storesQuery.refetch()}
              >
                Retry store locations
              </Button>
            )}
            {cityPointsQuery.isError && (
              <Button
                size="small"
                color="inherit"
                onClick={() => cityPointsQuery.refetch()}
              >
                Retry map positions
              </Button>
            )}
          </Alert>
        )}
        <div className="storeMapBody">
          <div
            className="storeMapCanvas"
            role="region"
            aria-label={`Map of ${cityGroups.length} ${
              cityGroups.length === 1 ? "city" : "cities"
            }`}
          >
            <div className="storeMapCanvasMeta">
              <span className="storeMapCanvasTag">
                {country ? getCountryName(country) : "Marketplace"}
              </span>
              <span className="storeMapCanvasTag">City-level locations</span>
            </div>
            <div className="storeMapRoadArt" aria-hidden="true">
              <svg viewBox="0 0 1000 620" preserveAspectRatio="none">
                <path
                  className="storeMapPark"
                  d="M28 86 178 45l81 88-64 102-155-14z"
                />
                <path
                  className="storeMapPark"
                  d="m768 54 189 21-28 147-133 29-72-91z"
                />
                <path
                  className="storeMapPark"
                  d="m80 442 112-62 118 43 18 143-176 18z"
                />
                <path
                  className="storeMapRiver"
                  d="M-40 374c148-71 184-24 294-75s175-151 306-126 178 108 263 58 130-96 230-103"
                />
                <g className="storeMapMinorRoads">
                  <path d="M96-30c22 112 5 183 63 282s44 194 5 398" />
                  <path d="M237-30c-32 98 50 189 64 280s-7 194 53 400" />
                  <path d="M393-30c58 107-7 179 37 270s109 182 78 410" />
                  <path d="M567-30c-48 103-4 194 31 275s-14 208 37 405" />
                  <path d="M735-30c-30 108 37 197 42 294s-62 191-26 386" />
                  <path d="M908-30c-60 120 7 196-12 286s48 186 68 394" />
                  <path d="M-30 125c170 42 289-33 422 18s281 22 640-31" />
                  <path d="M-30 260c143-28 248 41 374 7s326-24 682 48" />
                  <path d="M-30 512c157-63 265 29 402-19s291-39 658 32" />
                </g>
                <g className="storeMapMajorRoadCasing">
                  <path d="M-30 580c151-102 226-184 355-256S570 210 706 136 865 64 1030 4" />
                  <path d="M-30 58c132 68 255 95 397 101s291-8 663 116" />
                </g>
                <g className="storeMapMajorRoads">
                  <path d="M-30 580c151-102 226-184 355-256S570 210 706 136 865 64 1030 4" />
                  <path d="M-30 58c132 68 255 95 397 101s291-8 663 116" />
                </g>
                <path
                  className="storeMapMarketRoute"
                  d="M75 504c140-86 232-154 370-214s230-80 363-142"
                />
                <g className="storeMapRouteStops">
                  <circle cx="213" cy="422" r="5" />
                  <circle cx="444" cy="303" r="5" />
                  <circle cx="653" cy="218" r="5" />
                </g>
              </svg>
            </div>
            {cityGroups.length > 0 && (
              <div className="storeMapCanvasCaption" aria-hidden="true">
                <MapOutlinedIcon />
                <span>Local stores, mapped</span>
              </div>
            )}
            {loading && (
              <div className="storeMapLoading" role="status">
                <CircularProgress size={16} />
                <span>Finding local stores</span>
              </div>
            )}
            {!loading && !storesQuery.isError && cityGroups.length === 0 && (
              <div className="storeMapEmpty">
                <MapOutlinedIcon />
                <span>No public stores are listed in this area yet.</span>
              </div>
            )}
            {!loading &&
              bounds &&
              cityGroups.map((group) => {
                if (!group.point) return null;
                const position = mapPosition(group.point, bounds);
                // Positions come from live coordinates, hence the inline style.
                return (
                  <button
                    type="button"
                    key={group.key}
                    className={`storeMapMarker${selectedCity === group.key ? " isSelected" : ""}`}
                    style={position}
                    onClick={() => setSelectedCity(group.key)}
                    aria-label={`${group.name}${group.regionName ? `, ${group.regionName}` : ""}, ${group.stores.length} public stores`}
                    aria-pressed={selectedCity === group.key}
                  >
                    <span className="storeMapMarkerCount">
                      {group.stores.length}
                    </span>
                    <span className="storeMapMarkerLabel">
                      {group.name}
                      {group.regionName ? ` · ${group.regionName}` : ""}
                    </span>
                  </button>
                );
              })}
            {!loading && cityGroups.some((group) => !group.point) && (
              <div className="storeMapUnmappedNote">
                Some city names do not have a map position yet.
              </div>
            )}
          </div>

          <aside className="storeMapDirectory" aria-live="polite">
            {activeGroup ? (
              <>
                <button
                  type="button"
                  className="storeMapBack"
                  onClick={() => setSelectedCity("")}
                >
                  <>
                    <ArrowBackIcon fontSize="small" />
                    <span>All cities</span>
                  </>
                </button>
                <h3>{activeGroup.name}</h3>
                <p>
                  {activeGroup.stores.length} public{" "}
                  {activeGroup.stores.length === 1 ? "store" : "stores"}
                </p>
                <div className="storeMapStoreList">
                  {activeGroup.stores.map((store) => (
                    <Link
                      key={store.id}
                      to={`/store/${store.tenantSlug}`}
                      onClick={onClose}
                      className="storeMapStoreLink"
                    >
                      {store.logoUrl ? (
                        <img src={store.logoUrl} alt="" />
                      ) : (
                        <span className="storeMapStoreInitial">
                          {store.name.charAt(0).toUpperCase()}
                        </span>
                      )}
                      <span>
                        <strong>{store.name}</strong>
                        <small>{store.description || "View store"}</small>
                      </span>
                      <ChevronRightIcon aria-hidden="true" />
                    </Link>
                  ))}
                </div>
              </>
            ) : (
              <>
                <span className="storeMapDirectoryEyebrow">CITY DIRECTORY</span>
                <h3>Browse by city</h3>
                <p>Select a map marker or city to see local stores.</p>
                <div className="storeMapCityList">
                  {cityGroups.map((group) => (
                    <button
                      type="button"
                      key={group.key}
                      onClick={() => setSelectedCity(group.key)}
                    >
                      <span>
                        <strong>
                          {group.name}
                          {group.regionName
                            ? `, ${group.regionName}`
                            : group.regionCode
                              ? `, ${group.regionCode}`
                              : ""}
                        </strong>
                        <small>
                          {group.stores.length}{" "}
                          {group.stores.length === 1 ? "store" : "stores"}
                        </small>
                      </span>
                      <ChevronRightIcon aria-hidden="true" />
                    </button>
                  ))}
                </div>
              </>
            )}
          </aside>
        </div>
      </SharedDialog>
    </>
  );
}
