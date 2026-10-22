// Groups a store's categories by area (see wrhseapi's lib/categoryArea.js).
// Used by the Categories page and the product form's picker.
//
// Returns null when headings add nothing: a single-area store with
// everything filed, or a store with no profile. Otherwise one group per
// area in the store's order, then an `unfiled` group for categories with
// no area or one the store has left.
export type AreaItem = { areaId?: string | number | null };

export type Area = { id?: string | number; name?: string };

export type AreaGroup = {
  key: string | number | undefined;
  label: string | undefined;
  items: AreaItem[];
  unfiled?: boolean;
};

export function groupByArea<T extends AreaItem>(
  items: T[],
  areas: Area[] | null | undefined,
): (Omit<AreaGroup, "items"> & { items: T[] })[] | null {
  if (!areas || areas.length === 0) return null;
  const known = new Set<string | number | null | undefined>(
    areas.map((a) => a.id),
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
