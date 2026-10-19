import React from "react";
import i18n, { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import { CircularProgress, TextField } from "@mui/material";
import ImageOutlinedIcon from "@mui/icons-material/ImageOutlined";
import { cloudinaryUrl } from "../../lib/cloudinaryImage";
import CategoryImageEditor from "./CategoryImageEditor";

/** @typedef {string | number} Identifier */
/** @typedef {{id: Identifier, title: string, img?: string, areaId?: Identifier | null}} EntityItem */
/** @typedef {{id: Identifier, name: string}} StoreArea */
/** @param {{item: EntityItem, recentlyMovedId?: Identifier | null, movingId?: Identifier | null, deletingId?: Identifier | null, withImage?: boolean, editingImageId: Identifier | null, setEditingImageId: (id: Identifier | null) => void, areas: StoreArea[], pickArea: boolean, knownAreaIds: Set<Identifier>, onMoveArea?: (id: Identifier, areaId: Identifier | null) => Promise<void>, updatingImageId?: Identifier | null, onSaveImage: (id: Identifier, img: string) => Promise<void>, onCancelImage: () => void, onDelete: (item: EntityItem) => void}} props */
function CategoryEntityItemRow(props) {
  const { t } = useTranslation();
  const {
    item,
    recentlyMovedId,
    movingId,
    deletingId,
    withImage,
    editingImageId,
    setEditingImageId,
    areas,
    pickArea,
    knownAreaIds,
    onMoveArea,
    updatingImageId,
    onSaveImage,
    onCancelImage,
    onDelete,
  } = props;
  return (
    <li
      key={item.id}
      className={
        recentlyMovedId === item.id ? "storeSetupListItem--moved" : undefined
      }
      aria-busy={movingId === item.id}
    >
      <div className="storeSetupListItemRow">
        <div className="storeSetupListItemMain">
          {withImage &&
            (item.img ? (
              <img
                src={cloudinaryUrl(item.img, 160)}
                alt=""
                className="storeSetupListItemThumb"
                loading="lazy"
              />
            ) : (
              <span className="storeSetupListItemThumb storeSetupListItemThumb--empty">
                <ImageOutlinedIcon fontSize="inherit" />
              </span>
            ))}
          <span>{item.title}</span>
        </div>
        <div className="storeSetupRowActions">
          {/* Only when there's somewhere to move it. */}
          {areas.length > 0 &&
            (pickArea || !knownAreaIds.has(item.areaId ?? "")) && (
              <>
                <TextField
                  select
                  size="small"
                  className="storeSetupAreaSelect"
                  SelectProps={{ native: true }}
                  inputProps={{
                    "aria-label": i18n.t("merchantMsg.areaFor", {
                      title: item.title,
                    }),
                  }}
                  value={knownAreaIds.has(item.areaId ?? "") ? item.areaId : ""}
                  onChange={(e) => {
                    const area = areas.find(
                      (candidate) => String(candidate.id) === e.target.value,
                    );
                    if (area) onMoveArea?.(item.id, area.id);
                  }}
                  disabled={movingId === item.id}
                >
                  {!knownAreaIds.has(item.areaId ?? "") && (
                    <option value="" disabled>
                      {t("merchant.categoryEntityItemRow.chooseAnArea")}
                    </option>
                  )}
                  {areas.map((area) => (
                    <option key={area.id} value={area.id}>
                      {area.name}
                    </option>
                  ))}
                </TextField>
                {movingId === item.id && (
                  <span className="storeSetupAreaSaving" role="status">
                    <CircularProgress
                      size={16}
                      aria-label={t(
                        "merchant.categoryEntityItemRow.savingArea",
                      )}
                    />
                    <span>
                      {t("merchant.categoryEntityItemRow.savingArea2")}
                    </span>
                  </span>
                )}
              </>
            )}
          {withImage && (
            <button
              type="button"
              className="storeSetupEditImageBtn"
              onClick={() =>
                setEditingImageId(editingImageId === item.id ? null : item.id)
              }
            >
              {editingImageId === item.id
                ? t("merchant.categoryEntityItemRow.close")
                : t("merchant.categoryEntityItemRow.editImage")}
            </button>
          )}
          <button
            type="button"
            className="storeSetupDeleteBtn"
            onClick={() => onDelete(item)}
            disabled={deletingId === item.id}
          >
            {deletingId === item.id
              ? t("merchant.categoryEntityItemRow.deleting")
              : t("merchant.categoryEntityItemRow.delete")}
          </button>
        </div>
      </div>

      {withImage && editingImageId === item.id && (
        <CategoryImageEditor
          category={item}
          saving={updatingImageId === item.id}
          onSave={(newImg) => onSaveImage(item.id, newImg)}
          onCancel={onCancelImage}
        />
      )}
    </li>
  );
}

export default CategoryEntityItemRow;
