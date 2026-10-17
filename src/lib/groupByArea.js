// Groups a store's categories by area (see wrhseapi's lib/categoryArea.js).
// Used by the Categories page and the product form's picker.
//
// Returns null when headings add nothing: a single-area store with
// everything filed, or a store with no profile. Otherwise one group per
// area in the store's order, then an `unfiled` group for categories with
// no area or one the store has left.
/**
 * @typedef {Object} AreaItem
 * @property {string|number|null} [areaId]
 */

/**
 * @typedef {Object} Area
 * @property {string|number} [id]
 * @property {string} [name]
 */

/**
 * @typedef {Object} AreaGroup
 * @property {string|number|undefined} key
 * @property {string|undefined} label
 * @property {AreaItem[]} items
 * @property {boolean} [unfiled]
 */

/**
 * @template {AreaItem} T
 * @param {T[]} items
 * @param {Area[]|null|undefined} areas
 * @returns {(Omit<AreaGroup, "items"> & {items: T[]})[]|null}
 */
export function groupByArea(items, areas) {
  if (!areas || areas.length === 0) return null;
  const known = new Set(
    /** @type {Array<string|number|null|undefined>} */ (areas.map((a) => a.id)),
  );
  const unfiled = items.filter((item) => !known.has(item.areaId));
  if (areas.length === 1 && unfiled.length === 0) return null;
  return [
    ...areas.map((area) => ({
      key: area.id,
      label: area.name,
      items: items.filter((item) => item.areaId === area.id),
    })),
    ...(unfiled.length
      ? [
          {
            key: "unfiled",
            label: "Not in any of your areas",
            unfiled: true,
            items: unfiled,
          },
        ]
      : []),
  ];
}
