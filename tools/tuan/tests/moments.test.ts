// 发朋友圈 (T181): src/engine/moments.ts. Made-up goods only.
import { describe, expect, it } from "vitest";
import { cellsOf, MOMENTS_GOODS, postText, type Cell } from "../src/engine/moments";

const said = (cells: Cell[]) => cells.map((cell) => (cell.kind === "good" ? String(cell.at) : cell.kind === "photo" ? cell.id : cell.kind)).join(" ");
const photos = (n: number) => Array.from({ length: n }, (_, at) => `p${at}`);

describe("the pictures of a post", () => {
  it("fill their rows however many goods there are, the code in the middle of nine", () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8, 20].map((n) => said(cellsOf(n)))).toEqual([
      "0 how code",
      "0 1 code",
      "0 1 2 code",
      "0 1 2 3 list code",
      "0 1 2 3 4 code",
      "0 1 2 3 code 4 5 list how",
      "0 1 2 3 code 4 5 6 list",
      "0 1 2 3 code 4 5 6 7",
      "0 1 2 3 code 4 5 6 7",
    ]);
    expect(cellsOf(0)).toEqual([]);
  });

  it("a good or two with more photos has them in it, as many as fill whole rows", () => {
    expect(said(cellsOf(1, photos(1)))).toBe("0 p0 code");
    expect(said(cellsOf(1, photos(2)))).toBe("0 p0 p1 code");
    expect(said(cellsOf(1, photos(3)))).toBe("0 p0 p1 p2 how code");
    expect(said(cellsOf(1, photos(4)))).toBe("0 p0 p1 p2 p3 code");
    // (six would leave two holes and there's one thing to fill them with, so five it is)
    expect(said(cellsOf(1, photos(5)))).toBe("0 p0 p1 p2 p3 code");
    expect(said(cellsOf(1, photos(6)))).toBe("0 p0 p1 p2 code p3 p4 p5 how");
    expect(said(cellsOf(2, photos(9)))).toBe("0 1 p0 p1 code p2 p3 p4 p5");
  });

  it("any number of goods and photos: three, four, six or nine pictures, one code, never the same twice", () => {
    for (let goods = 1; goods <= 12; goods++)
      for (let more = 0; more <= 12; more++) {
        const cells = cellsOf(goods, photos(more));
        expect([3, 4, 6, 9]).toContain(cells.length);
        const words = cells.map((cell) => JSON.stringify(cell));
        expect(new Set(words).size).toBe(words.length);
        expect(cells.filter((cell) => cell.kind === "code")).toHaveLength(1);
        expect(cells.findIndex((cell) => cell.kind === "code")).toBe(cells.length === 9 ? 4 : cells.length - 1);
        expect(cells.filter((cell) => cell.kind === "good")).toHaveLength(Math.min(goods, MOMENTS_GOODS));
      }
  });
});

describe("the words that go with them", () => {
  const more = (n: number) => `还有 ${n} 样`;
  const goods = ["水饺", "馄饨", "包子", "烧卖", "锅贴", "花卷", "春卷"].map((name, n) => ({ sign: "🥟", name, price: `$${n + 10} / 份` }));
  it("name five at the most, say how many more, when and where, and what to do", () => {
    expect(postText({ title: "周末点心团", by: "示例小馆", goods, all: 9, facts: ["12月27日 周日 20:00 截单", "本拿比自取"], link: "https://example.test/t/1" }, more, "长按图里的码下单")).toBe(
      ["周末点心团 · 示例小馆", "🥟 水饺 $10 / 份", "🥟 馄饨 $11 / 份", "🥟 包子 $12 / 份", "🥟 烧卖 $13 / 份", "🥟 锅贴 $14 / 份", "还有 4 样", "12月27日 周日 20:00 截单", "本拿比自取", "长按图里的码下单", "https://example.test/t/1"].join("\n"),
    );
  });
  it("leave out what there is none of", () => {
    expect(postText({ title: "示例小馆", by: "", goods: [{ sign: "", name: "水饺", price: "" }], all: 1, facts: [], link: "https://example.test" }, more, "长按图里的码下单")).toBe("示例小馆\n水饺\n长按图里的码下单\nhttps://example.test");
  });
});
