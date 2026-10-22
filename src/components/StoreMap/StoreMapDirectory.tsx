import React from "react";
import { Link } from "react-router-dom";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import { useTranslation } from "../../i18n";
import type { StoreCityGroup } from "./storeMapData";

export function StoreMapDirectory(props: {
  activeGroup: StoreCityGroup | undefined;
  cityGroups: StoreCityGroup[];
  setSelectedCity: (key: string) => void;
  onClose: () => void;
}) {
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
