import React from "react";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import { AddCircleOutline as AddCircleOutlineIcon } from "@mui/icons-material";
import { Button, CircularProgress, TextField } from "@mui/material";
import type { Identifier, StoreArea } from "./useCategoryEntityDraft";

interface CategoryEntityComposerProps {
  composerId: string;
  itemLabel: string;
  withImage?: boolean;
  title: string;
  setTitle: (value: string) => void;
  img: string;
  setImg: (value: string) => void;
  handleAdd: (event: React.FormEvent<HTMLFormElement>) => void;
  pickArea: boolean;
  chosenAreaId?: Identifier | null;
  setNewAreaId: (value: Identifier) => void;
  areaList: StoreArea[];
  creating: boolean;
  areasReady?: boolean;
}

function CategoryEntityComposer(props: CategoryEntityComposerProps) {
  const { t } = useTranslation();
  const {
    composerId,
    itemLabel,
    withImage,
    title,
    setTitle,
    img,
    setImg,
    handleAdd,
    pickArea,
    chosenAreaId,
    setNewAreaId,
    areaList,
    creating,
    areasReady,
  } = props;
  return (
    <div className="storeCategoryComposer" id={`add-${composerId}`}>
      <div className="storeCategoryComposerHeading">
        <span className="storeEditorGraphic" aria-hidden="true">
          <AddCircleOutlineIcon />
        </span>
        <span className="storeCategoryEyebrow">
          {t("merchant.categoryEntityComposer.buildYourCollection")}
        </span>
        <h3>
          {t("merchant.categoryEntityComposer.addA")} {itemLabel}
        </h3>
        <p>
          {withImage
            ? t("merchant.categoryEntityComposer.aClearTitleAndImage")
            : t("merchant.categoryEntityComposer.useASpecificTitleTo")}
        </p>
      </div>
      <form onSubmit={handleAdd} className="storeSetupInlineForm">
        <TextField
          size="small"
          label={`New ${itemLabel} title`}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        {withImage && (
          <TextField
            size="small"
            label={t("merchant.categoryEntityComposer.imageUrlOptional")}
            value={img}
            onChange={(e) => setImg(e.target.value)}
          />
        )}
        {pickArea && (
          <TextField
            select
            size="small"
            id={`new-${itemLabel}-area`}
            label={t("merchant.categoryEntityComposer.area")}
            className="storeSetupAreaSelect"
            SelectProps={{ native: true }}
            InputLabelProps={{ shrink: true }}
            value={chosenAreaId}
            onChange={(e) => {
              const area = areaList.find(
                (item) => String(item.id) === e.target.value,
              );
              if (area) setNewAreaId(area.id);
            }}
          >
            {areaList.map((area) => (
              <option key={area.id} value={area.id}>
                {area.name}
              </option>
            ))}
          </TextField>
        )}
        <Button
          type="submit"
          variant="contained"
          disabled={creating || !title.trim() || (withImage && !areasReady)}
        >
          {creating ? (
            <CircularProgress size={20} color="inherit" />
          ) : (
            t("merchant.categoryEntityComposer.add")
          )}
        </Button>
      </form>
    </div>
  );
}
export default CategoryEntityComposer;
