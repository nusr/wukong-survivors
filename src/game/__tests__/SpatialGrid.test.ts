import { describe, it, expect } from "vitest";
import { SpatialGrid } from "../SpatialGrid";

type Item = { id: number; x: number; y: number };

const collect = (grid: SpatialGrid<Item>, x: number, y: number, r: number) => {
  const found: number[] = [];
  grid.forEachInRange(x, y, r, (item) => {
    found.push(item.id);
  });
  return found.sort((a, b) => a - b);
};

describe("SpatialGrid", () => {
  const items: Item[] = [
    { id: 1, x: 0, y: 0 },
    { id: 2, x: 30, y: 0 },
    { id: 3, x: -70, y: -70 },
    { id: 4, x: 500, y: 500 },
  ];

  it("returns only items strictly within the radius across cells", () => {
    const grid = new SpatialGrid<Item>(64, (i) => i);
    grid.rebuild(items);

    expect(collect(grid, 0, 0, 30)).toEqual([1]);
    expect(collect(grid, 0, 0, 31)).toEqual([1, 2]);
    expect(collect(grid, 0, 0, 100)).toEqual([1, 2, 3]);
    expect(collect(grid, 500, 500, 1)).toEqual([4]);
  });

  it("stops early when the callback returns true", () => {
    const grid = new SpatialGrid<Item>(64, (i) => i);
    grid.rebuild(items);
    let visited = 0;
    grid.forEachInRange(0, 0, 1000, () => {
      visited++;
      return true;
    });
    expect(visited).toBe(1);
  });

  it("forgets items from the previous rebuild", () => {
    const grid = new SpatialGrid<Item>(64, (i) => i);
    grid.rebuild(items);
    grid.rebuild([{ id: 9, x: 0, y: 0 }]);
    expect(collect(grid, 0, 0, 1000)).toEqual([9]);
  });
});
