import React, { useEffect, useMemo, useState } from "react";
import { useTranslation } from "../../i18n";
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
  const { t } = useTranslation();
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
          <span>{t("storeMap.exploreByArea")}</span>
          <span className="storeMapFilterHint">{t("storeMap.areaHint")}</span>
        </div>
        <FormControl size="small" fullWidth>
          <Select
            open={areaMenuOpen}
            onOpen={() => setAreaMenuOpen(true)}
            onClose={() => setAreaMenuOpen(false)}
            inputProps={{ "aria-label": t("storeMap.area") }}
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
            <MenuItem value="all">{t("storeMap.allAreas")}</MenuItem>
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
          <span>{t("storeMap.chooseCountry")}</span>
          <span className="storeMapFilterHint">
            {t("storeMap.countryHint")}
          </span>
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
                {option.flag}
              </span>
              <span>{option.name}</span>
            </li>
          )}
          renderInput={(params) => (
            <TextField
              {...params}
              placeholder={t("storeMap.searchCountries")}
              inputProps={{
                ...params.inputProps,
                "aria-label": t("storeMap.country"),
              }}
              InputProps={{
                ...params.InputProps,
                startAdornment: (
                  <>
                    {selectedCountry && (
                      <span
                        className="storeMapCountrySelectedFlag"
                        aria-hidden="true"
                      >
                        {selectedCountry.flag}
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
        {t("storeMap.resultCount", {
          cities: t("storeMap.cityCount", { count: cityCount }),
          stores: t("storeMap.storeCount", { count: storeCount }),
        })}
      </span>
    </div>
  );
}

/** @param {{error:string,storesError:boolean,cityPointsError:boolean,retryStores:()=>void,retryCityPoints:()=>void}} props */
export function StoreMapError(props) {
  const { error, storesError, cityPointsError, retryStores, retryCityPoints } =
    props;
  const { t } = useTranslation();
  if (!error) return null;
  return (
    <Alert severity="error" className="storeMapError">
      {error}
      {storesError && (
        <Button size="small" color="inherit" onClick={retryStores}>
          {t("storeMap.retryStores")}
        </Button>
      )}
      {cityPointsError && (
        <Button size="small" color="inherit" onClick={retryCityPoints}>
          {t("storeMap.retryPositions")}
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
  const { t } = useTranslation();
  return (
    <div
      className="storeMapCanvas"
      role="region"
      aria-label={t("storeMap.mapLabel", {
        cities: t("storeMap.cityCount", { count: cityGroups.length }),
      })}
    >
      <div className="storeMapCanvasMeta">
        <span className="storeMapCanvasTag">
          {country ? getCountryName(country) : t("storeMap.marketplace")}
        </span>
        <span className="storeMapCanvasTag">{t("storeMap.cityLevel")}</span>
      </div>
      <MapRoadArt />
      {cityGroups.length > 0 && (
        <div className="storeMapCanvasCaption" aria-hidden="true">
          <MapOutlinedIcon />
          <span>{t("storeMap.mapped")}</span>
        </div>
      )}
      {loading && (
        <div className="storeMapLoading" role="status">
          <CircularProgress size={16} />
          <span>{t("storeMap.finding")}</span>
        </div>
      )}
      {!loading && !storesError && cityGroups.length === 0 && (
        <div className="storeMapEmpty">
          <MapOutlinedIcon />
          <span>{t("storeMap.noStores")}</span>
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
              aria-label={
                group.regionName
                  ? t("storeMap.markerLabelRegion", {
                      city: group.name,
                      region: group.regionName,
                      stores: t("storeMap.publicStores", {
                        count: group.stores.length,
                      }),
                    })
                  : t("storeMap.markerLabel", {
                      city: group.name,
                      stores: t("storeMap.publicStores", {
                        count: group.stores.length,
                      }),
                    })
              }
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
        <div className="storeMapUnmappedNote">{t("storeMap.unmapped")}</div>
      )}
    </div>
  );
}

/** @param {{activeGroup:any,cityGroups:any[],setSelectedCity:(key:string)=>void,onClose:()=>void}} props */
export function StoreMapDirectory(props) {
  const { activeGroup, cityGroups, setSelectedCity, onClose } = props;
  const { t } = useTranslation();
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
            <span>{t("storeMap.allCities")}</span>
          </button>
          <h3>{activeGroup.name}</h3>
          <p>
            {t("storeMap.publicStores", { count: activeGroup.stores.length })}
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
                  <small>{store.description || t("storeMap.viewStore")}</small>
                </span>
                <ChevronRightIcon aria-hidden="true" />
              </Link>
            ))}
          </div>
        </>
      ) : (
        <>
          <span className="storeMapDirectoryEyebrow">
            {t("storeMap.directoryEyebrow")}
          </span>
          <h3>{t("storeMap.browseByCity")}</h3>
          <p>{t("storeMap.selectPrompt")}</p>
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
                    {t("storeMap.storeCount", { count: group.stores.length })}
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
