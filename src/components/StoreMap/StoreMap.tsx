import React, { Suspense, lazy, useState } from "react";
import MapOutlinedIcon from "@mui/icons-material/MapOutlined";
import { useTranslation } from "../../i18n";
import "./StoreMap.scss";

// The launcher is on every page; the dialog behind it (map art, city
// directory, store queries) loads the first time someone opens it.
const StoreMapDialog = lazy(() => import("./StoreMapDialog"));

export default function StoreMap() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  // Kept mounted after the first opening, so closing animates and its
  // state survives a reopen.
  const [opened, setOpened] = useState(false);

  const openMap = () => {
    setOpened(true);
    setOpen(true);
  };

  return (
    <>
      <button
        type="button"
        className="storeMapLauncher"
        aria-label={t("storeMap.open")}
        title={t("storeMap.launcherTitle")}
        onClick={openMap}
      >
        <MapOutlinedIcon />
        <span>{t("storeMap.launcher")}</span>
      </button>

      {opened && (
        <Suspense fallback={null}>
          <StoreMapDialog open={open} onClose={() => setOpen(false)} />
        </Suspense>
      )}
    </>
  );
}
