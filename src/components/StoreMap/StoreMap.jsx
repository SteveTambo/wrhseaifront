// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import React, { Suspense, lazy, useState } from "react";
import MapOutlinedIcon from "@mui/icons-material/MapOutlined";
import "./StoreMap.scss";

// The launcher is on every page; the dialog behind it (map art, city
// directory, store queries) loads the first time someone opens it.
const StoreMapDialog = lazy(() => import("./StoreMapDialog"));

export default function StoreMap() {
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
        aria-label="Open store map"
        title="Explore stores by city"
        onClick={openMap}
      >
        <MapOutlinedIcon />
        <span>Explore map</span>
      </button>

      {opened && (
        <Suspense fallback={null}>
          <StoreMapDialog open={open} onClose={() => setOpen(false)} />
        </Suspense>
      )}
    </>
  );
}
