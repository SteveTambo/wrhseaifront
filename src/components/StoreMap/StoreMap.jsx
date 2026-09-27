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
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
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
    left: `${8 + ((point.longitude - bounds.minLongitude) / horizontalSpan) * 84}%`,
    top: `${90 - ((point.latitude - bounds.minLatitude) / verticalSpan) * 80}%`,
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
    Promise.all([detectCountry(), fetchAreas()])
      .then(async ([detectedCountry, areaList]) => {
        if (cancelled) return;
        const countryCode = String(detectedCountry || "ke").toUpperCase();
        setCountry(countryCode);
        setAreas(areaList);
        const [publicStores, cities] = await Promise.all([
          fetchStores({
            ...(areaSlug !== "all" ? { areaSlug } : {}),
            buyerCountry: countryCode,
          }),
          SUPPORTED_COUNTRIES.includes(countryCode)
            ? loadCityMapPoints(countryCode)
            : Promise.resolve([]),
        ]);
        if (cancelled) return;
        setCityPoints(cities);
        setStores(
          publicStores.filter(
            (store) =>
              store.isPublic !== false &&
              (!store.status || store.status === "APPROVED") &&
              String(
                store.locationCountry || store.country || "",
              ).toUpperCase() === countryCode &&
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
  }, [open, areaSlug]);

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

  const activeGroup = cityGroups.find(({ name }) => name === selectedCity);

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
        <ArrowForwardIcon />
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
            <span className="storeMapEyebrow">WRHSE MARKETPLACE</span>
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
            {cityGroups.length} {cityGroups.length === 1 ? "city" : "cities"} ?{" "}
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
            aria-label={`${cityGroups.length} city groups on the map`}
          >
            <div className="storeMapCanvasMeta">
              <span>{country ? getCountryName(country) : "Marketplace"}</span>
              <span>City-level locations</span>
            </div>
            <div className="storeMapGrid" aria-hidden="true" />
            {loading && (
              <div className="storeMapLoading">
                <CircularProgress size={30} />
                <span>Finding local stores</span>
              </div>
            )}
            {!loading && !error && cityGroups.length === 0 && (
              <div className="storeMapEmpty">
                <MapOutlinedIcon />
                <strong>No mapped stores yet</strong>
                <span>
                  Public stores with a city location will appear here.
                </span>
              </div>
            )}
            {!loading &&
              bounds &&
              cityGroups.map((group, index) => {
                const position = group.point
                  ? mapPosition(group.point, bounds)
                  : null;
                if (!position) return null;
                return (
                  <button
                    type="button"
                    key={group.name}
                    className={`storeMapMarker${selectedCity === group.name ? " isSelected" : ""}`}
                    style={{ ...position, "--marker-order": index }}
                    onClick={() => setSelectedCity(group.name)}
                    aria-label={`${group.name}, ${group.stores.length} stores`}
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
                  ? All cities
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
                      onClick={() => setOpen(false)}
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
                      <span aria-hidden="true">?</span>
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
                      key={group.name}
                      onClick={() => setSelectedCity(group.name)}
                    >
                      <span>
                        <strong>{group.name}</strong>
                        <small>
                          {group.stores.length}{" "}
                          {group.stores.length === 1 ? "store" : "stores"}
                        </small>
                      </span>
                      <span aria-hidden="true">?</span>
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
