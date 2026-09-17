// Groups a store's categories under the areas they're filed in. A store can
// be listed in several areas, and each category belongs to one of them (see
// wrhseapi's lib/categoryArea.js). Used by the Categories page and the
// product form's category picker.
//
// Returns null where headings would say nothing: a store in a single area
// with every category filed under it (the plain list it always had), and a
// store with no profile yet (no areas to show). Otherwise one group per
// area in the store's own order, plus, last, the categories filed under no
// area or under one the store has since left, flagged `unfiled`.
/**
 * @typedef {Object} AreaItem
 * @property {string|number} areaId
 */

/**
 * @typedef {Object} Area
 * @property {string|number} id
 * @property {string} name
 */

/**
 * @typedef {Object} AreaGroup
 * @property {string|number} key
 * @property {string} label
 * @property {AreaItem[]} items
 * @property {boolean} [unfiled]
 */

/**
 * @param {AreaItem[]} items
 * @param {Area[]|null|undefined} areas
 * @returns {AreaGroup[]|null}
 */
export function groupByArea(items, areas) {
  if (!areas || areas.length === 0) return null;
  const known = new Set(areas.map((a) => a.id));
  const unfiled = items.filter((item) => !known.has(item.areaId));
  if (areas.length === 1 && unfiled.length === 0) return null;
  return [
    ...areas.map((area) => ({
      key: area.id,
      label: area.name,
      items: items.filter((item) => item.areaId === area.id),
    })),
    ...(unfiled.length
      ? [{ key: "unfiled", label: "Not in any of your areas", unfiled: true, items: unfiled }]
      : []),
  ];
}
