import { describe, expect, it } from "vitest";
import { citiesOf, xhsPost, type XhsInput, type XhsWords } from "../src/engine/xhs";

const words: XhsWords = {
  buyTitle: (shop, title) => `${shop}开团｜${title}`,
  shopTitle: (city, kind, shop) => `${city ?? ""}${kind}｜${shop}`,
  kindWord: () => "农场",
  thisTime: (title) => "这次开团：" + title,
  goodsHead: "店里有：",
  more: (n) => `还有 ${n} 样`,
  how: (ways) => "怎么拿：" + ways,
  pickup: (places) => places ? places + "自取" : "可以自取",
  delivery: "可以送货",
  post: "可以邮寄",
  find: (_shop, address) => `浏览器打开 ${address} 就能下单`,
  and: "、",
  ways: "；",
  city: {
    "north-vancouver": "North Vancouver", "west-vancouver": "West Vancouver",
    "port-coquitlam": "Port Coquitlam", "port-moody": "Port Moody", "new-westminster": "New Westminster",
    richmond: "Richmond", burnaby: "Burnaby", coquitlam: "Coquitlam", surrey: "Surrey", delta: "Delta",
    langley: "Langley", "white-rock": "White Rock", "maple-ridge": "Maple Ridge", vancouver: "Vancouver",
  },
  tags: {
    always: ["Vancouver", "Van Finds"],
    kind: { kitchen: [], bakery: [], handmade: [], care: [], farm: ["Fresh", "Farm"], leader: ["GroupBuy"], play: [], salon: [], other: [] },
    groupBuy: ["GroupBuy"],
  },
};

const input: XhsInput = {
  shop: "小田", address: "changle.ca/tuan/s/xiaotian", kind: "farm", title: "冬日蔬菜", line: "周末采摘。",
  goods: [{ name: "菠菜", price: "$2.00/lb" }], when: "截单：周五 20:00",
  pickup: ["北温东门 123 Lonsdale", "列治文 超市门口"], delivery: ["Burnaby 南区"], posts: true,
};

describe("citiesOf", () => {
  it("recognizes every name in both languages and preserves order", () => {
    const ids = Object.keys(words.city);
    expect(citiesOf(Object.values(words.city).map((city) => city.toUpperCase()))).toEqual(ids);
    expect(citiesOf("北温 西温 高贵林港 满地宝 新西敏 列治文 本拿比 高贵林 素里 三角洲 兰里 白石镇 枫树岭 温哥华".split(" "))).toEqual(ids);
  });

  it("takes one city per place and keeps only the first occurrence of each", () => {
    expect(citiesOf(["8888 Westminster Hwy, Richmond", "北温哥华", "North Vancouver", "Port Coquitlam", "列治文"]))
      .toEqual(["richmond", "north-vancouver", "port-coquitlam"]);
    expect(citiesOf(["温哥华、素里", "高贵林港"])).toEqual(["vancouver", "port-coquitlam"]);
    expect(citiesOf(["Downtown", "下单后发具体门牌"])).toEqual([]);
  });
});

describe("xhsPost", () => {
  it("keeps the group's blocks in order, with cities alone for pickup and area tags", () => {
    expect(xhsPost(input, words)).toEqual({
      title: "小田开团｜冬日蔬菜",
      body: [
        "周末采摘。",
        "这次开团：冬日蔬菜\n菠菜 $2.00/lb",
        "截单：周五 20:00\n怎么拿：North Vancouver、Richmond自取；可以送货；可以邮寄",
        "浏览器打开 changle.ca/tuan/s/xiaotian 就能下单",
        "#Fresh #Farm #GroupBuy #NorthVancouver #Richmond #Burnaby #Vancouver #VanFinds",
      ].join("\n\n"),
    });
  });

  it("falls back to the group's title or shop name, cutting by code point only if necessary", () => {
    const title = "🍐".repeat(20);
    expect(xhsPost({ ...input, title }, words).title).toBe(title);
    expect(xhsPost({ ...input, title: title + "梨" }, words).title).toBe("🍐".repeat(19) + "…");
    expect(xhsPost({ ...input, title: null, shop: title }, words).title).toBe(title);
  });

  it("names only a pickup city in a shop title and omits empty blocks", () => {
    const shop = { ...input, title: null, when: "随时都能订" };
    const post = xhsPost(shop, words);
    expect(post.title).toBe("North Vancouver农场｜小田");
    expect(post.body).toContain("店里有：\n菠菜 $2.00/lb\n\n随时都能订");
    expect(post.body).not.toContain("#GroupBuy");
    const other = xhsPost({ ...shop, pickup: ["车站"], goods: [], line: "", when: null }, words);
    expect(other.title).toBe("农场｜小田");
    expect(other.body.startsWith("怎么拿：可以自取；可以送货；可以邮寄\n\n")).toBe(true);
    const empty = xhsPost({ ...shop, goods: [], pickup: [], delivery: [], posts: false, line: "", when: null }, words);
    expect(empty.body).toBe(words.find(input.shop, input.address) + "\n\n#Fresh #Farm #Vancouver #VanFinds");
  });

  it("lists six goods, counting the rest, then drops goods before shortening the line", () => {
    const goods = Array.from({ length: 9 }, (_, n) => ({ name: "菜" + n, price: "$3" }));
    const { body } = xhsPost({ ...input, goods }, words);
    expect(body).toContain("菜5 $3\n还有 3 样");
    expect(body).not.toContain("菜6");
    const long = xhsPost({ ...input, goods, line: "🍐".repeat(1100) }, words);
    expect([...long.body]).toHaveLength(1000);
    expect(long.body).toContain("🍐\n\n这次开团：冬日蔬菜\n还有 9 样");
    expect(long.body.endsWith("#VanFinds")).toBe(true);
  });

  it("deduplicates and drops the last cities first, keeping the always tags", () => {
    const post = xhsPost({ ...input, kind: "leader", pickup: Object.values(words.city) }, words);
    expect(post.body.split("\n").at(-1)).toBe("#GroupBuy #NorthVancouver #WestVancouver #PortCoquitlam #PortMoody #NewWestminster #Vancouver #VanFinds");
  });

  it("keeps links, contact details, pickup names and addresses out of both fields: only the shop's own address, once, as words", () => {
    const post = xhsPost({
      ...input, shop: "小田 changle.ca", title: "冬日蔬菜 https://example.org",
      line: "周末采摘。604-555-0123", goods: [{ name: "菠菜 shop@example.com", price: "$2" }],
      pickup: ["温哥华西区 下单后发具体门牌"],
    }, words);
    const text = (post.title + post.body).replace("浏览器打开 changle.ca/tuan/s/xiaotian 就能下单", "");
    expect(post.body).toContain("浏览器打开 changle.ca/tuan/s/xiaotian 就能下单");
    expect(text).not.toMatch(/http|changle\.ca|example|555|温哥华西区|具体门牌/i);
  });
});
