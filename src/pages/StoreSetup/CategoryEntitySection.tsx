import React from "react";
import CategoryEntityItemRow from "./CategoryEntityItemRow";
import { CategoryEntityHeader, CategoryEntityList } from "./CategoryEntityList";
import CategoryEntityComposer from "./CategoryEntityComposer";
import { useCategoryEntityDraft } from "./useCategoryEntityDraft";
import type {
  EntityItem,
  Identifier,
  StoreArea,
} from "./useCategoryEntityDraft";

interface EntitySectionProps {
  label: string;
  itemLabel: string;
  description?: string;
  items: EntityItem[] | null;
  error?: string | null;
  onCreate: (
    fields: { title: string; img?: string; areaId?: Identifier | null },
    key: string,
  ) => Promise<void>;
  onDelete: (item: EntityItem) => void;
  creating: boolean;
  deletingId?: Identifier | null;
  withImage?: boolean;
  onUpdateImage?: (id: Identifier, img: string) => Promise<void>;
  updatingImageId?: Identifier | null;
  areas?: StoreArea[] | null;
  areasReady?: boolean;
  onMoveArea?: (id: Identifier, areaId: Identifier | null) => Promise<void>;
  movingId?: Identifier | null;
  recentlyMovedId?: Identifier | null;
}

// Simple CRUD for categories and sub-categories. `areas` (categories only)
// enables grouping by area (lib/groupByArea.js) and area pickers.
function EntitySection(props: EntitySectionProps) {
  const {
    label,
    itemLabel,
    description,
    items,
    error,
    onCreate,
    onDelete,
    creating,
    deletingId,
    withImage,
    onUpdateImage,
    updatingImageId,
    areas,
    areasReady,
    onMoveArea,
    movingId,
    recentlyMovedId,
  } = props;
  const draft = useCategoryEntityDraft({
    itemLabel,
    items,
    areas,
    withImage,
    onCreate,
    onUpdateImage,
  });
  const {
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
  } = draft;

  const renderItem = (item: EntityItem) => (
    <CategoryEntityItemRow
      key={item.id}
      item={item}
      recentlyMovedId={recentlyMovedId}
      movingId={movingId}
      deletingId={deletingId}
      withImage={withImage}
      editingImageId={editingImageId}
      setEditingImageId={setEditingImageId}
      areas={areaList}
      pickArea={pickArea}
      knownAreaIds={knownAreaIds}
      onMoveArea={onMoveArea}
      updatingImageId={updatingImageId}
      onSaveImage={handleImageSave}
      onCancelImage={() => setEditingImageId(null)}
      onDelete={onDelete}
    />
  );

  return (
    <div className="storeSetupPanel storeSetupEntityPanel storeCategoryEditor">
      <CategoryEntityHeader
        label={label}
        itemLabel={itemLabel}
        description={description}
        items={items}
        composerId={composerId}
      />
      <div className="storeCategoryLayout">
        <CategoryEntityList
          label={label}
          itemLabel={itemLabel}
          items={items}
          groups={groups}
          error={error}
          renderItem={renderItem}
        />
        <CategoryEntityComposer
          composerId={composerId}
          itemLabel={itemLabel}
          withImage={withImage}
          title={title}
          setTitle={setTitle}
          img={img}
          setImg={setImg}
          handleAdd={handleAdd}
          pickArea={pickArea}
          chosenAreaId={chosenAreaId}
          setNewAreaId={setNewAreaId}
          areaList={areaList}
          creating={creating}
          areasReady={areasReady}
        />
      </div>
    </div>
  );
}

export { EntitySection };
