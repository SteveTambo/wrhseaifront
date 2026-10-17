import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Alert,
  Autocomplete,
  Button,
  CircularProgress,
  FormControl,
  MenuItem,
  Select,
  TextField,
} from "@mui/material";
import SearchOutlinedIcon from "@mui/icons-material/SearchOutlined";
import MapOutlinedIcon from "@mui/icons-material/MapOutlined";
import PlaceOutlinedIcon from "@mui/icons-material/PlaceOutlined";
import PublicOutlinedIcon from "@mui/icons-material/PublicOutlined";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import {
  getCountryName,
  SUPPORTED_COUNTRIES,
} from "../../lib/deliveryLocations";
import { mapPosition } from "./storeMapUtils";

/** @param {{areas:any[],areaSlug:string,setAreaSlug:(slug:string)=>void,country:string,setCountry:(country:string)=>void,countryChosenRef:{current:boolean},cityCount:number,storeCount:number,areaMenuOpen:boolean,setAreaMenuOpen:(open:boolean)=>void}} props */
export function StoreMapToolbar(props) {
  const [countrySearch, setCountrySearch] = useState("");
  const {
    areas,
    areaSlug,
    setAreaSlug,
    country,
    setCountry,
    countryChosenRef,
    cityCount,
    storeCount,
    areaMenuOpen,
    setAreaMenuOpen,
  } = props;
  const countries = useMemo(
    () =>
      SUPPORTED_COUNTRIES.map((code) => ({
        code,
        name: getCountryName(code),
        flag: String.fromCodePoint(
          ...code
            .toUpperCase()
            .split("")
            .map((char) => 127397 + char.charCodeAt(0)),
        ),
      })),
    [],
  );
  const selectedCountry = countries.find((option) => option.code === country);
  useEffect(() => {
    setCountrySearch(selectedCountry?.name || "");
  }, [selectedCountry?.code, selectedCountry?.name]);
  return (
    <div className="storeMapToolbar">
      <div className="storeMapFilterCard storeMapAreaFilter">
        <div className="storeMapFilterHeading">
          <PlaceOutlinedIcon aria-hidden="true" />
          <span>Explore by area</span>
          <span className="storeMapFilterHint">AREA</span>
        </div>
        <FormControl size="small" fullWidth>
          <Select
            open={areaMenuOpen}
            onOpen={() => setAreaMenuOpen(true)}
            onClose={() => setAreaMenuOpen(false)}
            inputProps={{ "aria-label": "Area" }}
            value={areaSlug}
            MenuProps={{
              PaperProps: { className: "storeMapAreaMenu" },
              MenuListProps: { className: "storeMapAreaMenuList" },
            }}
            onChange={(event) => {
              setAreaSlug(event.target.value);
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
      </div>
      <div className="storeMapFilterCard storeMapCountryFilter">
        <div className="storeMapFilterHeading">
          <PublicOutlinedIcon aria-hidden="true" />
          <span>Choose a country</span>
          <span className="storeMapFilterHint">COUNTRY</span>
        </div>
        <Autocomplete
          size="small"
          options={countries}
          value={selectedCountry || null}
          inputValue={countrySearch}
          openOnFocus
          getOptionLabel={(option) => option.name}
          isOptionEqualToValue={(option, value) => option.code === value.code}
          onOpen={() => setCountrySearch("")}
          onClose={() => setCountrySearch(selectedCountry?.name || "")}
          onInputChange={(_, value, reason) => {
            if (reason === "input" || reason === "clear") {
              setCountrySearch(value);
            }
          }}
          onChange={(_, option) => {
            if (!option) return;
            countryChosenRef.current = true;
            setCountry(option.code);
            setCountrySearch(option.name);
            setAreaSlug("all");
          }}
          slotProps={{
            paper: { className: "storeMapCountryMenu" },
            listbox: { className: "storeMapCountryMenuList" },
          }}
          renderOption={(optionProps, option) => (
            <li {...optionProps} key={option.code}>
              <span className="storeMapCountryOptionFlag" aria-hidden="true">
                {option.code}
              </span>
              <span>{option.name}</span>
            </li>
          )}
          renderInput={(params) => (
            <TextField
              {...params}
              placeholder="Search countries"
              inputProps={{ ...params.inputProps, "aria-label": "Country" }}
              InputProps={{
                ...params.InputProps,
                startAdornment: (
                  <>
                    {selectedCountry && (
                      <span
                        className="storeMapCountrySelectedFlag"
                        aria-hidden="true"
                      >
                        {selectedCountry.code}
                      </span>
                    )}
                    {params.InputProps.startAdornment}
                  </>
                ),
                endAdornment: (
                  <>
                    <SearchOutlinedIcon
                      className="storeMapCountrySearchIcon"
                      fontSize="small"
                    />
                    {params.InputProps.endAdornment}
                  </>
                ),
              }}
            />
          )}
        />
      </div>
      <span className="storeMapResultCount">
        <span className="storeMapStatusDot" aria-hidden="true" />
        {cityCount} {cityCount === 1 ? "city" : "cities"} · {storeCount}{" "}
        {storeCount === 1 ? "store" : "stores"}
      </span>
    </div>
  );
}

/** @param {{error:string,storesError:boolean,cityPointsError:boolean,retryStores:()=>void,retryCityPoints:()=>void}} props */
export function StoreMapError(props) {
  const { error, storesError, cityPointsError, retryStores, retryCityPoints } =
    props;
  if (!error) return null;
  return (
    <Alert severity="error" className="storeMapError">
      {error}
      {storesError && (
        <Button size="small" color="inherit" onClick={retryStores}>
          Retry store locations
        </Button>
      )}
      {cityPointsError && (
        <Button size="small" color="inherit" onClick={retryCityPoints}>
          Retry map positions
        </Button>
      )}
    </Alert>
  );
}

/** @param {{country:string,cityGroups:any[],bounds:any,loading:boolean,storesError:boolean,selectedCity:string,setSelectedCity:(key:string)=>void}} props */
export function StoreMapCanvas(props) {
  const {
    country,
    cityGroups,
    bounds,
    loading,
    storesError,
    selectedCity,
    setSelectedCity,
  } = props;
  return (
    <div
      className="storeMapCanvas"
      role="region"
      aria-label={`Map of ${cityGroups.length} ${cityGroups.length === 1 ? "city" : "cities"}`}
    >
      <div className="storeMapCanvasMeta">
        <span className="storeMapCanvasTag">
          {country ? getCountryName(country) : "Marketplace"}
        </span>
        <span className="storeMapCanvasTag">City-level locations</span>
      </div>
      <MapRoadArt />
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
      {!loading && !storesError && cityGroups.length === 0 && (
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
              <span className="storeMapMarkerCount">{group.stores.length}</span>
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
  );
}

/** @param {{activeGroup:any,cityGroups:any[],setSelectedCity:(key:string)=>void,onClose:()=>void}} props */
export function StoreMapDirectory(props) {
  const { activeGroup, cityGroups, setSelectedCity, onClose } = props;
  return (
    <aside className="storeMapDirectory" aria-live="polite">
      {activeGroup ? (
        <>
          <button
            type="button"
            className="storeMapBack"
            onClick={() => setSelectedCity("")}
          >
            <ArrowBackIcon fontSize="small" />
            <span>All cities</span>
          </button>
          <h3>{activeGroup.name}</h3>
          <p>
            {activeGroup.stores.length} public{" "}
            {activeGroup.stores.length === 1 ? "store" : "stores"}
          </p>
          <div className="storeMapStoreList">
            {activeGroup.stores.map((/** @type {any} */ store) => (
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
  );
}

function MapRoadArt() {
  return (
    <div className="storeMapRoadArt" aria-hidden="true">
      <svg viewBox="0 0 1000 620" preserveAspectRatio="none">
        <path className="storeMapPark" d="M28 86 178 45l81 88-64 102-155-14z" />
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
  );
}
