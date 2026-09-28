import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Alert,
  CircularProgress,
  Dialog,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import MapOutlinedIcon from "@mui/icons-material/MapOutlined";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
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
    .trim()
    .toLocaleLowerCase();

function positionForCity(cityName, cityPoints) {
  const city = cityPoints.find(
    (point) => normalizeCity(point.name) === normalizeCity(cityName),
  );
  if (!city) return null;
  const latitude = Number(city.latitude);
  const longitude = Number(city.longitude);
  return Number.isFinite(latitude) && Number.isFinite(longitude)
    ? { latitude, longitude }
    : null;
}

function mapPosition(point, bounds) {
  const horizontalSpan = Math.max(
    bounds.maxLongitude - bounds.minLongitude,
    0.15,
  );
  const verticalSpan = Math.max(bounds.maxLatitude - bounds.minLatitude, 0.15);
  return {
    left: `${7 + ((point.longitude - bounds.minLongitude) / horizontalSpan) * 86}%`,
    top: `${9 + (1 - (point.latitude - bounds.minLatitude) / verticalSpan) * 82}%`,
  };
}

export default function StoreMap() {
  const [open, setOpen] = useState(false);
  const [country, setCountry] = useState("");
  const [areas, setAreas] = useState([]);
  const [areaSlug, setAreaSlug] = useState("all");
  const [stores, setStores] = useState([]);
  const [cityPoints, setCityPoints] = useState([]);
  const [selectedCity, setSelectedCity] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return undefined;
    let cancelled = false;
    setLoading(true);
    setError("");
    setCountry("");

    fetchAreas()
      .then((areaList) => {
        if (!cancelled) setAreas(areaList);
      })
      .catch(() => {
        // Area filtering is optional; keep store discovery working if this
        // independent request is unavailable.
        if (!cancelled) setAreas([]);
      });

    detectCountry().then((detectedCountry) => {
      if (!cancelled) setCountry(String(detectedCountry || "ke").toUpperCase());
    });

    return () => {
      cancelled = true;
    };
  }, [open]);

  useEffect(() => {
    if (!open || !country) return undefined;
    let cancelled = false;
    setLoading(true);
    setError("");

    const citiesPromise = SUPPORTED_COUNTRIES.includes(country)
      ? loadCityMapPoints(country).catch(() => [])
      : Promise.resolve([]);
    Promise.all([
      fetchStores({
        ...(areaSlug !== "all" ? { areaSlug } : {}),
        buyerCountry: country,
      }),
      citiesPromise,
    ])
      .then(([publicStores, cities]) => {
        if (cancelled) return;
        setCityPoints(cities);
        setStores(
          publicStores.filter(
            (store) =>
              store.isPublic !== false &&
              (!store.status || store.status === "APPROVED") &&
              String(
                store.locationCountry || store.country || "",
              ).toUpperCase() === country &&
              Boolean(store.locationCity || store.city),
          ),
        );
      })
      .catch(() => {
        if (!cancelled)
          setError("Store locations could not be loaded. Please try again.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [areaSlug, country, open]);

  const cityGroups = useMemo(() => {
    const grouped = new Map();
    stores.forEach((store) => {
      const city = String(store.locationCity || store.city || "").trim();
      if (!city) return;
      const group = grouped.get(city) || [];
      group.push(store);
      grouped.set(city, group);
    });
    return [...grouped.entries()]
      .map(([name, cityStores]) => ({
        name,
        stores: cityStores.sort((a, b) => a.name.localeCompare(b.name)),
        point: positionForCity(name, cityPoints),
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [cityPoints, stores]);

  const activeGroup = cityGroups.find(({ name }) => name === selectedCity);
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

  const openMap = () => {
    setAreaSlug("all");
    setSelectedCity("");
    setOpen(true);
  };

  return (
    <>
      <button
        type="button"
        className="storeMapLauncher"
        aria-label="Open store map"
        title="Explore stores by city"
        onClick={openMap}
      >
        <MapOutlinedIcon />
        <span>Explore map</span>
      </button>

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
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
            <p>
              Public stores in{" "}
              {country ? getCountryName(country) : "your country"}, grouped by
              city.
            </p>
          </div>
          <button
            type="button"
            aria-label="Close store map"
            onClick={() => setOpen(false)}
          >
            <CloseIcon />
          </button>
        </div>

        <div className="storeMapToolbar">
          <FormControl size="small" className="storeMapAreaFilter">
            <InputLabel id="store-map-area-label">Area</InputLabel>
            <Select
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
          <span className="storeMapResultCount">
            <span className="storeMapStatusDot" aria-hidden="true" />
            {cityGroups.length} {cityGroups.length === 1 ? "city" : "cities"} ·{" "}
            {stores.length} {stores.length === 1 ? "store" : "stores"}
          </span>
        </div>

        {error && (
          <Alert severity="error" className="storeMapError">
            {error}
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
            {!loading && !error && cityGroups.length === 0 && (
              <div className="storeMapEmpty">
                <MapOutlinedIcon />
                <span>No public stores are listed in this area yet.</span>
              </div>
            )}
            {!loading &&
              bounds &&
              cityGroups.map((group, index) => {
                if (!group.point) return null;
                const position = mapPosition(group.point, bounds);
                return (
                  <button
                    type="button"
                    key={group.name}
                    className={`storeMapMarker${selectedCity === group.name ? " isSelected" : ""}`}
                    style={{ ...position, "--marker-order": index }}
                    onClick={() => setSelectedCity(group.name)}
                    aria-label={`${group.name}, ${group.stores.length} public stores`}
                    aria-pressed={selectedCity === group.name}
                  >
                    <span className="storeMapMarkerCount">
                      {group.stores.length}
                    </span>
                    <span className="storeMapMarkerLabel">{group.name}</span>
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
                  {activeGroup.stores.map((store, index) => (
                    <Link
                      key={store.id}
                      to={`/store/${store.tenantSlug}`}
                      onClick={() => setOpen(false)}
                      className="storeMapStoreLink"
                      style={{ "--store-order": index }}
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
                  {cityGroups.map((group, index) => (
                    <button
                      type="button"
                      key={group.name}
                      style={{ "--city-order": index }}
                      onClick={() => setSelectedCity(group.name)}
                    >
                      <span>
                        <strong>{group.name}</strong>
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
      </Dialog>
    </>
  );
}
