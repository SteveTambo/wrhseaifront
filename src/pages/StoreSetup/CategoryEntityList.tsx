import React from "react";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import { CircularProgress } from "@mui/material";
import CategoryOutlinedIcon from "@mui/icons-material/CategoryOutlined";
import ImageOutlinedIcon from "@mui/icons-material/ImageOutlined";
import type { AreaGroup } from "../../lib/groupByArea";
import type { EntityItem } from "./useCategoryEntityDraft";

export type EntityGroup = Omit<AreaGroup, "items"> & { items: EntityItem[] };

interface CategoryEntityHeaderProps {
  label: string;
  itemLabel: string;
  description?: string;
  items: EntityItem[] | null;
  composerId: string;
}

function CategoryEntityHeader(props: CategoryEntityHeaderProps) {
  const { t } = useTranslation();
  const { label, itemLabel, description, items, composerId } = props;
  return (
    <div className="storeSetupPanelHeader">
      <div>
        <span className="storeEditorGraphic" aria-hidden="true">
          <CategoryOutlinedIcon />
        </span>
        <span className="storeCategoryEyebrow">
          {t("merchant.categoryEntityList.storeOrganization")}
        </span>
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
            {t("merchant.categoryEntityList.add")} {itemLabel}
          </a>
        </div>
      )}
    </div>
  );
}

interface CategoryEntityListProps {
  label: string;
  itemLabel: string;
  items: EntityItem[] | null;
  groups: EntityGroup[] | null;
  error?: string | null;
  renderItem: (item: EntityItem) => React.ReactNode;
}

function CategoryEntityList(props: CategoryEntityListProps) {
  const { t } = useTranslation();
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
                {t("merchant.categoryEntityList.moveTheseIntoOneOf")}
              </p>
            )}
            {group.items.length === 0 ? (
              <div className="storeCategoryEmpty">
                <ImageOutlinedIcon aria-hidden="true" />
                <h3>
                  {t("merchant.categoryEntityList.no")} {label.toLowerCase()}{" "}
                  yet
                </h3>
                <p>
                  {t("merchant.categoryEntityList.addYourFirst")} {itemLabel}{" "}
                  {t("merchant.categoryEntityList.toHelpBuyersFindWhat")}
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
          <h3>
            {t("merchant.categoryEntityList.no")} {label.toLowerCase()} yet
          </h3>
          <p>
            {t("merchant.categoryEntityList.addYourFirst")} {itemLabel}{" "}
            {t("merchant.categoryEntityList.toHelpBuyersFindWhat")}
          </p>
        </div>
      ) : (
        <ul className="storeSetupList">{items.map(renderItem)}</ul>
      )}
    </div>
  );
}

export { CategoryEntityHeader, CategoryEntityList };
