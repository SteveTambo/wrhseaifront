import React from "react";
import CategoryEntityItemRow from "./CategoryEntityItemRow";
import { CategoryEntityHeader, CategoryEntityList } from "./CategoryEntityList";
import CategoryEntityComposer from "./CategoryEntityComposer";
import { useCategoryEntityDraft } from "./useCategoryEntityDraft";

/** @typedef {string | number} Identifier */
/** @typedef {{id: Identifier, title: string, img?: string, areaId?: Identifier | null}} EntityItem */
/** @typedef {{id: Identifier, name: string}} StoreArea */
/**
 * @typedef {Object} EntitySectionProps
 * @property {string} label
 * @property {string} itemLabel
 * @property {string} [description]
 * @property {EntityItem[] | null} items
 * @property {string | null} [error]
 * @property {(fields: {title: string, img?: string, areaId?: Identifier | null}, key: string) => Promise<void>} onCreate
 * @property {(item: EntityItem) => void} onDelete
 * @property {boolean} creating
 * @property {string | number | null} [deletingId]
 * @property {boolean} [withImage]
 * @property {(id: string | number, img: string) => Promise<void>} [onUpdateImage]
 * @property {string | number | null} [updatingImageId]
 * @property {StoreArea[] | null} [areas]
 * @property {boolean} [areasReady]
 * @property {(id: Identifier, areaId: Identifier | null) => Promise<void>} [onMoveArea]
 * @property {string | number | null} [movingId]
 * @property {string | number | null} [recentlyMovedId]
 */
/** @typedef {{id: string | number, title: string, img?: string}} CategoryImage */

// Simple CRUD for categories and sub-categories. `areas` (categories only)
// enables grouping by area (lib/groupByArea.js) and area pickers.
/** @param {EntitySectionProps} props */
function EntitySection(props) {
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

  /** @param {EntityItem} item */
  const renderItem = (item) => (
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
