import { useState } from "react";
import { groupByArea } from "../../lib/groupByArea";

/** @typedef {{id: string | number, title: string, img?: string, areaId: number}} EntityItem */
/** @typedef {{id: number, name: string}} StoreArea */

/**
 * @param {{itemLabel: string, items: EntityItem[] | null, areas?: StoreArea[] | null, withImage?: boolean, onCreate: (fields: {title: string, img?: string, areaId?: number}, key: string) => Promise<void>, onUpdateImage?: (id: string | number, img: string) => Promise<void>}} options
 */
function useCategoryEntityDraft(options) {
  const { itemLabel, items, areas, withImage, onCreate, onUpdateImage } =
    options;
  const [title, setTitle] = useState("");
  const [img, setImg] = useState("");
  const [editingImageId, setEditingImageId] = useState(
    /** @type {string | number | null} */ (null),
  );
  const [newAreaId, setNewAreaId] = useState(
    /** @type {number | null} */ (null),
  );
  // Reuse this key when a create request is retried; rotate it only on success.
  const [idempotencyKey, setIdempotencyKey] = useState(() =>
    crypto.randomUUID(),
  );

  const composerId = itemLabel.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const areaList = areas || [];
  const knownAreaIds = new Set(areaList.map((area) => area.id));
  const pickArea = areaList.length > 1;
  const chosenAreaId = knownAreaIds.has(newAreaId ?? Number.NaN)
    ? newAreaId
    : areaList[0]?.id;
  const groups = areas && items ? groupByArea(items, areas) : null;

  /** @param {React.FormEvent<HTMLFormElement>} event */
  const handleAdd = async (event) => {
    event.preventDefault();
    if (!title.trim()) return;
    try {
      await onCreate(
        {
          title: title.trim(),
          ...(withImage && img.trim() ? { img: img.trim() } : {}),
          ...(areaList.length && chosenAreaId != null
            ? { areaId: chosenAreaId }
            : {}),
        },
        idempotencyKey,
      );
    } catch {
      // Preserve the draft and key so the merchant can safely retry.
      return;
    }
    setTitle("");
    setImg("");
    setIdempotencyKey(crypto.randomUUID());
  };

  /** @param {string | number} id @param {string} newImg */
  const handleImageSave = async (id, newImg) => {
    try {
      await onUpdateImage?.(id, newImg);
    } catch {
      // Keep the editor and draft open when saving fails.
      return;
    }
    setEditingImageId(null);
  };

  return {
    title,
    setTitle,
    img,
    setImg,
    editingImageId,
    setEditingImageId,
    setNewAreaId,
    composerId,
    areaList,
    knownAreaIds,
    pickArea,
    chosenAreaId,
    groups,
    handleAdd,
    handleImageSave,
  };
}

export { useCategoryEntityDraft };
