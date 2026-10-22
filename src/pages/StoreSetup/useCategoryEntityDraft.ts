import { useState, type FormEvent } from "react";
import { groupByArea } from "../../lib/groupByArea";

export type Identifier = string | number;

export type EntityItem = {
  id: string | number;
  title: string;
  img?: string;
  areaId?: Identifier | null;
};

export type StoreArea = { id: Identifier; name: string };

type CategoryEntityDraftOptions = {
  itemLabel: string;
  items: EntityItem[] | null;
  areas?: StoreArea[] | null;
  withImage?: boolean;
  onCreate: (
    fields: { title: string; img?: string; areaId?: Identifier | null },
    key: string,
  ) => Promise<void>;
  onUpdateImage?: (id: string | number, img: string) => Promise<void>;
};

function useCategoryEntityDraft({
  itemLabel,
  items,
  areas,
  withImage,
  onCreate,
  onUpdateImage,
}: CategoryEntityDraftOptions) {
  const [title, setTitle] = useState("");
  const [img, setImg] = useState("");
  const [editingImageId, setEditingImageId] = useState<string | number | null>(
    null,
  );
  const [newAreaId, setNewAreaId] = useState<Identifier | null>(null);
  // Reuse this key when a create request is retried; rotate it only on success.
  const [idempotencyKey, setIdempotencyKey] = useState(() =>
    crypto.randomUUID(),
  );

  const composerId = itemLabel.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const areaList = areas || [];
  const knownAreaIds = new Set<Identifier>(areaList.map((area) => area.id));
  const pickArea = areaList.length > 1;
  const chosenAreaId =
    newAreaId !== null && knownAreaIds.has(newAreaId)
      ? newAreaId
      : areaList[0]?.id;
  const groups = areas && items ? groupByArea(items, areas) : null;

  const handleAdd = async (event: FormEvent<HTMLFormElement>) => {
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

  const handleImageSave = async (id: string | number, newImg: string) => {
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
