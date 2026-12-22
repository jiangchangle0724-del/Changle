import { describe, expect, it } from "vitest";
import type { HomeOffer, HomePage, HomeShop } from "../src/api";
import { weeklyPicks, weeklyPost, type WeeklyInput, type WeeklyWords } from "../src/engine/weekly";

const day = 86_400_000;
const now = 20 * day;
const home = (offers: HomeOffer[], shops: HomeShop[] = []): HomePage => ({ offers, shops, now, goods: [], sales: [] });
const offer = (id: string, closesAt: number, opensAt: number | null = null, slug = id): HomeOffer => ({
  id, title: id, closesAt, opensAt, shop: { slug, name: slug, kind: "farm" },
  orders: null, photo: null, goods: [], items: 1, weighed: false, pickups: 1, areas: [], freeFrom: null, spend: null,
});
const shop = (slug: string, since: number): HomeShop => ({
  slug, since, name: slug, kind: "farm", about: "", tagline: "", cover: null, logo: null,
  color: "amber", open: 0, stars: null, reviews: 0, ways: null, shots: [],
});

describe("weeklyPicks", () => {
  it("orders open buys by closing, then this week's upcoming buys by opening, with two per shop across both", () => {
    const page = home([
      offer("later", now + 9 * day, now + 7 * day),
      offer("open", now + 8 * day, null, "a"),
      offer("third", now + 3 * day, now + 1, "a"),
      offer("closed", now - 1),
      offer("first", now + 2, null, "a"),
      offer("next", now + 10 * day, now + day),
      offer("too late", now + 9 * day, now + 7 * day + 1),
    ], [shop("old", now - 7 * day - 1), shop("week", now - 7 * day), shop("a", now), shop("today", now - 1)]);
    const picks = weeklyPicks(page, now);
    expect(picks.buys.map((b) => b.id)).toEqual(["first", "open", "next", "later"]);
    expect(picks.shops.map((s) => s.slug)).toEqual(["today", "week"]);
  });

  it("fills only the places left after the buys, eight pictures in all", () => {
    const offers = Array.from({ length: 10 }, (_, i) => offer(String(i), now + i + 1));
    const shops = [shop("earlier", now - day), shop("latest", now)];
    expect(weeklyPicks(home(offers, shops), now)).toEqual({ buys: offers.slice(0, 8), shops: [] });
    const seven = offers.slice(0, 7);
    expect(weeklyPicks(home(seven, shops), now)).toEqual({ buys: seven, shops: [shops[1]] });
  });
});

const words: WeeklyWords = {
  title: (shops, buys) => `本周温村好物｜${shops} 家店 · ${buys} 个团`,
  short: "本周温村好物",
  intro: "这周的团",
  buyLine: (shop, title, when, places) => `「${shop}」${title}，${when}` + (places ? `（${places}）` : ""),
  newShops: (list) => "新开的店：" + list,
  find: "搜店名就能下单",
  and: "、",
  city: {
    "north-vancouver": "North Vancouver", "west-vancouver": "West Vancouver", "port-coquitlam": "Port Coquitlam",
    "port-moody": "Port Moody", "new-westminster": "New Westminster", richmond: "列治文", burnaby: "本拿比",
    coquitlam: "高贵林", surrey: "素里", delta: "三角洲", langley: "兰里", "white-rock": "白石",
    "maple-ridge": "枫树岭", vancouver: "温哥华",
  },
  tags: {
    always: ["温哥华美食", "温哥华团购", "大温", "温村好物"],
    kind: {
      play: ["玩乐"], salon: ["美甲"], farm: ["农场", "蔬果"], bakery: ["烘焙"], kitchen: ["温哥华美食"], handmade: ["手作"],
      care: ["手工皂"], leader: ["温哥华团购"], other: ["好物"],
    },
  },
};
const input: WeeklyInput = {
  from: "12月14日", to: "12月20日",
  buys: [
    { shop: "小田 changle.ca", title: "冬菜 https://example.org", when: "截单 周一", places: ["北温东门 123 Main", "北温", "Richmond", "本拿比"] },
    { shop: "小田 changle.ca", title: "红薯 604-555-0123", when: "周三 开团", places: ["超市门口"] },
  ],
  shops: ["小麦 微信：abc", "小厨 shop@example.org"],
  kinds: ["farm", "bakery", "kitchen"],
};

describe("weeklyPost", () => {
  it("counts shops once, gives cities alone, and drops the last city tags first", () => {
    const post = weeklyPost(input, words);
    expect(post.title).toBe(words.title(3, 2));
    expect(post.body).toBe([
      words.intro, "「小田」冬菜，截单 周一（North Vancouver、列治文、本拿比）", "「小田」红薯，周三 开团",
      "新开的店：「小麦」、「小厨」", words.find, "#农场 #烘焙 #温哥华美食 #NorthVancouver #列治文 #温哥华团购 #大温 #温村好物",
    ].join("\n\n"));
    expect(post.title + post.body).not.toMatch(/http|changle\.ca|123 Main|东门|超市|555|微信|example/i);
  });

  it("counts distinct shops with identical names and kinds", () => {
    const post = weeklyPost({ ...input, buys: [], shops: ["小田", "小田"], kinds: ["farm", "farm"] }, words);
    expect(post.title).toBe(words.title(2, 0));
  });

  it("uses the short title past twenty characters and keeps always tags even with many kinds", () => {
    const kinds = ["farm", "bakery", "handmade", "care", "other"] as const;
    const post = weeklyPost({ ...input, buys: [], shops: [...kinds], kinds: [...kinds] }, { ...words, title: () => "果".repeat(21) });
    expect(post.title).toBe(words.short);
    expect(post.body.split("\n").at(-1)).toBe("#农场 #烘焙 #手作 #手工皂 #温哥华美食 #温哥华团购 #大温 #温村好物");
  });

  it("drops whole lines from the end, leaving the new shops and footer", () => {
    const buys = ["梨", "杏", "桃"].map((fruit) => ({ ...input.buys[0], title: fruit.repeat(400) }));
    const { body } = weeklyPost({ ...input, buys }, words);
    expect([...body].length).toBeLessThanOrEqual(1000);
    expect(body).toContain("梨".repeat(400));
    expect(body).toContain("杏".repeat(400));
    expect(body).not.toContain("桃");
    expect(body).toContain("新开的店：「小麦」、「小厨」\n\n" + words.find);
    expect(body.endsWith("#温村好物")).toBe(true);
  });
});

describe("T66 #13 public roundup", () => {
  it("excludes demo buys and shops even before applying the cap, including an empty week", () => {
    const sample = { ...offer("sample", now + day), demo: true };
    const fake = { ...shop("sample", now), demo: true };
    expect(weeklyPicks(home([sample], [fake, shop("old", now - 8 * day)]), now)).toEqual({ buys: [], shops: [] });
    const real = shop("sprout", now - 1);
    expect(weeklyPicks(home([], [fake, real]), now)).toEqual({ buys: [], shops: [real] });
  });

  it("passes independent shop and buy counts to the title, omitting the buy intro for new shops alone", () => {
    const labels = { ...words, title: (shops: number, buys: number) => `${shops} shops · ${buys} buys` };
    expect(weeklyPost(input, labels).title).toBe("3 shops · 2 buys");
    const fresh = weeklyPost({ ...input, buys: [], kinds: ["farm", "farm"] }, labels);
    expect(fresh.title).toBe("2 shops · 0 buys");
    expect(fresh.body).not.toContain(words.intro);
    expect(fresh.body).toContain("小麦");
  });
});
