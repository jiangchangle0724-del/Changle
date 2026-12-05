// 顾客备注和标签 (src/engine/customers.ts): a customer's note and tags as the merchant's page sends
// them, as the database keeps them, and a shop's tags in use.
import { describe, expect, it } from "vitest";
import { CUSTOMER_NOTE_MAX, readCustomerNote, TAG_MAX, TAGS_MAX, tagsIn, tagsInUse } from "../src/engine/customers";

describe("顾客备注和标签", () => {
  it("takes a few tags, each a tidy line of its length, the same one once; a note cut to its length", () => {
    expect(readCustomerNote({ note: "  不要香菜\n\n\n送到楼下  ", tags: [" VIP ", "熟客", "vip", "忌  口"] })).toEqual({ note: "不要香菜\n\n送到楼下", tags: ["VIP", "熟客", "忌 口"] });
    expect(readCustomerNote({ tags: [] })).toEqual({ note: "", tags: [] });
    expect(readCustomerNote({ note: "好".repeat(CUSTOMER_NOTE_MAX + 20), tags: [] })).toMatchObject({ note: "好".repeat(CUSTOMER_NOTE_MAX) });
    expect(readCustomerNote({ tags: ["好".repeat(TAG_MAX)] })).toMatchObject({ tags: ["好".repeat(TAG_MAX)] });
    for (const bad of [{ tags: ["好".repeat(TAG_MAX + 1)] }, { tags: [""] }, { tags: ["  "] }, { tags: [5] }, { tags: Array.from({ length: TAGS_MAX + 1 }, (_, n) => `t${n}`) }, { tags: "VIP" }, { note: 5, tags: [] }, {}, null, []]) expect(readCustomerNote(bad)).toBe("bad");
  });

  it("reads tags as kept, and counts a shop's, the most used first", () => {
    expect(tagsIn('["VIP","熟客"]')).toEqual(["VIP", "熟客"]);
    expect(tagsIn("not json")).toEqual([]);
    expect(tagsIn('[1,"VIP"]')).toEqual(["VIP"]);
    expect(tagsInUse([{ tags: ["熟客", "VIP"] }, { tags: ["VIP"] }, { tags: [] }, { tags: ["忌口"] }])).toEqual([
      { tag: "VIP", n: 2 },
      { tag: "忌口", n: 1 },
      { tag: "熟客", n: 1 },
    ]);
  });
});
