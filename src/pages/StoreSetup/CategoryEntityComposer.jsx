import React from "react";
import { AddCircleOutline as AddCircleOutlineIcon } from "@mui/icons-material";
import { Button, CircularProgress, TextField } from "@mui/material";

/** @param {{composerId: string, itemLabel: string, withImage?: boolean, title: string, setTitle: (value: string) => void, img: string, setImg: (value: string) => void, handleAdd: (event: React.FormEvent<HTMLFormElement>) => void, pickArea: boolean, chosenAreaId?: string | number | null, setNewAreaId: (value: string | number) => void, areaList: Array<{id:string | number,name:string}>, creating: boolean, areasReady?: boolean}} props */
function CategoryEntityComposer(props) {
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
        <span className="storeCategoryEyebrow">Build your collection</span>
        <h3>Add a {itemLabel}</h3>
        <p>
          {withImage
            ? "A clear title and image help buyers explore your store."
            : "Use a specific title to make browsing easier."}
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
            label="Image URL (optional)"
            value={img}
            onChange={(e) => setImg(e.target.value)}
          />
        )}
        {pickArea && (
          <TextField
            select
            size="small"
            id={`new-${itemLabel}-area`}
            label="Area"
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
          {creating ? <CircularProgress size={20} color="inherit" /> : "Add"}
        </Button>
      </form>
    </div>
  );
}
export default CategoryEntityComposer;
