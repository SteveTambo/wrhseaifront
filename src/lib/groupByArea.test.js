// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import { describe, it, expect } from "vitest";
import { groupByArea } from "./groupByArea";

describe("groupByArea", () => {
  it("returns null when the store has no areas set up yet", () => {
    expect(groupByArea([{ areaId: "a1" }], [])).toBeNull();
    expect(groupByArea([{ areaId: "a1" }], null)).toBeNull();
    expect(groupByArea([{ areaId: "a1" }], undefined)).toBeNull();
  });

  it("returns null for a single-area store with nothing unfiled — the plain list it always had", () => {
    const areas = [{ id: "a1", name: "Nairobi" }];
    const items = [{ areaId: "a1" }, { areaId: "a1" }];
    expect(groupByArea(items, areas)).toBeNull();
  });

  it("groups items under each area, in the store's own area order", () => {
    const areas = [
      { id: "a1", name: "Nairobi" },
      { id: "a2", name: "Mombasa" },
    ];
    const items = [
      { areaId: "a2", sku: "y" },
      { areaId: "a1", sku: "x" },
    ];
    const groups = groupByArea(items, areas);
    expect(groups.map((g) => g.label)).toEqual(["Nairobi", "Mombasa"]);
    expect(groups[0].items).toEqual([{ areaId: "a1", sku: "x" }]);
    expect(groups[1].items).toEqual([{ areaId: "a2", sku: "y" }]);
  });

  it("files items under an area the store has since left as a trailing unfiled group", () => {
    const areas = [{ id: "a1", name: "Nairobi" }];
    const items = [
      { areaId: "a1", sku: "x" },
      { areaId: "gone", sku: "orphan" },
    ];
    const groups = groupByArea(items, areas);
    const last = groups[groups.length - 1];
    expect(last.unfiled).toBe(true);
    expect(last.key).toBe("unfiled");
    expect(last.items).toEqual([{ areaId: "gone", sku: "orphan" }]);
  });

  it("still shows the unfiled group for a single-area store, since that IS worth a heading", () => {
    const areas = [{ id: "a1", name: "Nairobi" }];
    const items = [{ areaId: "gone" }];
    const groups = groupByArea(items, areas);
    expect(groups).toHaveLength(2);
    expect(groups[0].items).toEqual([]);
    expect(groups[1].unfiled).toBe(true);
  });
});
