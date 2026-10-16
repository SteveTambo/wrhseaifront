import React from "react";
import { CircularProgress } from "@mui/material";
import CategoryOutlinedIcon from "@mui/icons-material/CategoryOutlined";
import ImageOutlinedIcon from "@mui/icons-material/ImageOutlined";

/** @param {{label: string, itemLabel: string, description?: string, items: any[] | null, composerId: string}} props */
function CategoryEntityHeader(props) {
  const { label, itemLabel, description, items, composerId } = props;
  return (
    <div className="storeSetupPanelHeader">
      <div>
        <span className="storeEditorGraphic" aria-hidden="true">
          <CategoryOutlinedIcon />
        </span>
        <span className="storeCategoryEyebrow">Store organization</span>
        <h2>{label}</h2>
        {description && (
          <p className="storeSetupPanelDescription">{description}</p>
        )}
      </div>
      {items !== null && (
        <div className="storeCategoryHeaderMeta">
          <span className="storeCategoryCount">
            {items.length}{" "}
            {items.length === 1 ? itemLabel : label.toLowerCase()}
          </span>
          {/* On a phone the form sits below the whole list; this jumps to it. */}
          <a className="storeCategoryJump" href={`#add-${composerId}`}>
            Add {itemLabel}
          </a>
        </div>
      )}
    </div>
  );
}

/** @param {{label: string, itemLabel: string, items: any[] | null, groups: any[] | null, error?: string | null, renderItem: (item: any) => React.ReactNode}} props */
function CategoryEntityList(props) {
  const { label, itemLabel, items, groups, error, renderItem } = props;
  return (
    <div className="storeCategoryCollection">
      {items === null ? (
        // Don't spin forever if the first load failed.
        !error && <CircularProgress size={28} />
      ) : groups ? (
        groups.map((group) => (
          <div className="storeSetupAreaGroup" key={group.key}>
            <h3 className="storeSetupAreaGroupHeading">
              <span>{group.label}</span>
              <span className="storeCategoryGroupCount" aria-hidden="true">
                {group.items.length}
              </span>
            </h3>
            {/* Unfiled categories show in every area, or none if the store left
                that area. Either way they should be filed. */}
            {group.unfiled && (
              <p className="storeSetupPanelDescription">
                Move these into one of your store's areas so they show on the
                right area page.
              </p>
            )}
            {group.items.length === 0 ? (
              <div className="storeCategoryEmpty">
                <ImageOutlinedIcon aria-hidden="true" />
                <h3>No {label.toLowerCase()} yet</h3>
                <p>
                  Add your first {itemLabel} to help buyers find what they need.
                </p>
              </div>
            ) : (
              <ul className="storeSetupList">{group.items.map(renderItem)}</ul>
            )}
          </div>
        ))
      ) : items.length === 0 ? (
        <div className="storeCategoryEmpty">
          <ImageOutlinedIcon aria-hidden="true" />
          <h3>No {label.toLowerCase()} yet</h3>
          <p>Add your first {itemLabel} to help buyers find what they need.</p>
        </div>
      ) : (
        <ul className="storeSetupList">{items.map(renderItem)}</ul>
      )}
    </div>
  );
}

export { CategoryEntityHeader, CategoryEntityList };
