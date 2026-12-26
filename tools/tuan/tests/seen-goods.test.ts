// 最近看过 (T172, src/client/api.ts): the goods whose pages a phone opened, kept on that phone alone. Made-up goods.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type Good = { offerId: string; itemId: string; name: string; photo: string | null; price: number; unit: string; at: number };
type Api = { seenGoods(now?: number): Good[]; setSeen(goods: Good[]): void; seeGood(good: Omit<Good, "at">, same: string[], now?: number): void; keptGoods(): Good[] };
const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 26, 6);
const good = (itemId: string, more: Partial<Good> = {}): Omit<Good, "at"> => ({ offerId: "offer", itemId, name: `商品 ${itemId}`, photo: null, price: 900, unit: "each", ...more });

describe("最近看过 (T172)", async () => {
  // (the browser's module, loaded at run time: the Workers' tests stay free of the DOM)
  const { seenGoods, setSeen, seeGood, keptGoods } = await vi.importActual<Api>("../src/client/api");
  const storage = new Map<string, string>();
  beforeEach(() => {
    storage.clear();
    vi.stubGlobal("localStorage", { getItem: (key: string) => storage.get(key) ?? null, setItem: (key: string, value: string) => storage.set(key, value), removeItem: (key: string) => storage.delete(key) });
    setSeen([]);
  });
  afterEach(() => vi.unstubAllGlobals());
  const ids = (now = NOW) => seenGoods(now).map((one) => one.itemId);

  it("puts the latest first, each good once", () => {
    seeGood(good("bread"), ["bread"], NOW);
    seeGood(good("jam"), ["jam"], NOW + 1);
    seeGood(good("bread", { price: 800 }), ["bread"], NOW + 2);
    expect(ids()).toEqual(["bread", "jam"]);
    // (as it was when it was looked at last: 比上次看便宜 counts from there)
    expect(seenGoods(NOW)[0]).toMatchObject({ price: 800, at: NOW + 2 });
  });

  it("has a good with options once, by the one looked at last", () => {
    const sizes = ["small", "large"];
    seeGood(good("small"), sizes, NOW);
    seeGood(good("tea"), ["tea"], NOW);
    seeGood(good("large"), sizes, NOW);
    expect(ids()).toEqual(["large", "tea"]);
    // (the same ids in another group buy are other goods)
    seeGood(good("small", { offerId: "other" }), sizes, NOW);
    expect(ids()).toEqual(["small", "large", "tea"]);
  });

  it("remembers thirty, for a month", () => {
    for (let n = 1; n <= 32; n++) seeGood(good(`g${n}`), [`g${n}`], NOW + n);
    expect(ids()).toHaveLength(30);
    expect([ids()[0], ids()[29]]).toEqual(["g32", "g3"]);
    expect(ids(NOW + 30 * DAY + 10)).toEqual(Array.from({ length: 22 }, (_, at) => `g${32 - at}`));
    expect(ids(NOW + 31 * DAY)).toEqual([]);
  });

  it("is cleared and put back whole, and leaves the goods kept alone", () => {
    storage.set("tuan.goods", JSON.stringify([{ ...good("kept"), at: NOW }]));
    seeGood(good("bread"), ["bread"], NOW);
    const was = seenGoods(NOW);
    setSeen([]);
    expect(ids()).toEqual([]);
    setSeen(was);
    expect(ids()).toEqual(["bread"]);
    expect(keptGoods().map((one) => one.itemId)).toEqual(["kept"]);
  });

  it("reads what isn't a list of goods as none", () => {
    for (const odd of ["{}", "nonsense", '[null, 3, {"offerId":"offer"}, {"offerId":"offer","itemId":"x","name":"x","price":"9","unit":"each","at":1}]']) {
      storage.set("tuan.seen", odd);
      expect(ids()).toEqual([]);
    }
  });
});
