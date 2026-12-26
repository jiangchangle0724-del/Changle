// 袋子标签 (T142; src/engine/labels.ts): where on the paper each label goes, and how many pages they take.
import { describe, expect, it } from "vitest";
import { onPage, PAPER_KINDS, PAPERS, pagesOf, perPage } from "../src/engine/labels";

describe("labels on their paper", () => {
  it("every label of a page is on it, whole, and none over another", () => {
    for (const kind of PAPER_KINDS) {
      const { page, size } = PAPERS[kind];
      const all = onPage(kind, 100, 0);
      expect(all).toHaveLength(perPage(kind));
      for (const { x, y } of all) {
        expect(x).toBeGreaterThanOrEqual(0);
        expect(x + size[0]).toBeLessThanOrEqual(page[0] + 1e-9);
        expect(y + size[1]).toBeLessThanOrEqual(page[1] + 1e-9);
      }
      for (const a of all) for (const b of all) if (a !== b) expect(a.x + size[0] <= b.x + 1e-9 || b.x + size[0] <= a.x + 1e-9 || a.y + size[1] <= b.y + 1e-9 || b.y + size[1] <= a.y + 1e-9).toBe(true);
    }
  });

  it("ten to a sheet, across and then down; one to a label printer's page", () => {
    expect([pagesOf("sheet", 1), pagesOf("sheet", 10), pagesOf("sheet", 11), pagesOf("roll", 3), pagesOf("sheet", 0)]).toEqual([1, 1, 2, 3, 1]);
    expect(onPage("sheet", 12, 0).map(({ nth }) => nth)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(onPage("sheet", 12, 1).map(({ nth }) => nth)).toEqual([10, 11]);
    const [first, second, third] = onPage("sheet", 12, 0);
    expect([second.y, third.x]).toEqual([first.y, first.x]);
    expect([second.x, third.y]).toEqual([0.17 + 4.16, 0.5 + 2]);
    expect(onPage("roll", 3, 2)).toEqual([{ nth: 2, x: 0, y: 0 }]);
  });

  it("a sheet partly used already starts after what's gone", () => {
    expect(pagesOf("sheet", 8, 2)).toBe(1);
    expect(pagesOf("sheet", 8, 3)).toBe(2);
    const first = onPage("sheet", 8, 0, 3);
    expect(first.map(({ nth }) => nth)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(first[0]).toEqual({ nth: 0, x: 0.17 + 4.16, y: 0.5 + 2 });
    expect(onPage("sheet", 8, 1, 3)).toEqual([{ nth: 7, x: 0.17, y: 0.5 }]);
  });
});
