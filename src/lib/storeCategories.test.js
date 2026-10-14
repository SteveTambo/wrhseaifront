import { describe, expect, it } from "vitest";
import { groupStoreCategories } from "./storeCategories";

describe("groupStoreCategories", () => {
  it("combines repeated visible titles while preserving all category ids", () => {
    const grouped = groupStoreCategories([
      { id: 1, title: "Screenings", areaId: 3 },
      { id: 2, title: " screenings ", areaId: 3, img: "screenings.jpg" },
      { id: 3, title: "Drinks", areaId: 4 },
    ]);

    expect(grouped).toHaveLength(2);
    expect(grouped[0]).toMatchObject({
      id: 1,
      title: "Screenings",
      categoryIds: [1, 2],
      img: "screenings.jpg",
    });
    expect(grouped[1]).toMatchObject({
      id: 3,
      title: "Drinks",
      categoryIds: [3],
    });
  });

  it("does not merge untitled categories", () => {
    expect(
      groupStoreCategories([
        { id: 1, title: null },
        { id: 2, title: "" },
      ]).map((category) => category.categoryIds),
    ).toEqual([[1], [2]]);
  });
});
