// 商家的话，两种语言 (T82; src/engine/words.ts, src/server/words.ts, src/client/i18n.ts): what's translated and into
// what, what a translation must keep, and the Worker saying a shop's words with a stand-in for Claude.
import { env } from "cloudflare:workers";
import { describe, expect, it, vi } from "vitest";
import type { ApiError, HomePage, Made, OfferPage, OrderPage, SearchPage, ShopPage, WordsPage, Worded } from "../src/api";
import { ASK_CHARS, ASK_TEXTS, askedLang, inLang, keepsFacts, langOf, lineIn, questionsOf, startOf, textsIn, tidySaid, toSay, wantedIn, type ShopText } from "../src/engine/words";
import { makeCode } from "../src/engine/ids";
import { translateWords } from "../src/server/claude";
import { sayDue, sayWords } from "../src/server/words";
import worker from "../src/server/worker";
import { SESSION } from "./accounts";
import { offerDoc } from "./sample";

const DAY = 86_400_000;

describe("which texts are translated", () => {
  it("a text with Chinese in it is Chinese, one with a word in it English, and the rest needs no translation", () => {
    expect(["手工水饺", "Milk Toast 北海道吐司", "Sourdough loaf"].map(langOf)).toEqual(["zh", "zh", "en"]);
    for (const same of ["45cm", "S / M / L", "10", "500 ml", "pay@example.com", "https://example.com/menu", "wx_amei88", "FP-1234", ""]) expect(langOf(same), same).toBeNull();
    expect(wantedIn({ kind: "good", text: "手工水饺" })).toBe("en");
    expect(wantedIn({ kind: "good", text: "Sourdough loaf" })).toBe("zh");
    // (a street address in English letters is one in Chinese too)
    expect(wantedIn({ kind: "address", text: "4500 Kingsway, Burnaby" })).toBeNull();
    expect(wantedIn({ kind: "address", text: "列治文 No. 3 Road 附近" })).toBe("en");
    expect(toSay([{ kind: "good", text: "水饺" }, { kind: "set", text: "水饺" }, { kind: "option", text: "45cm" }])).toEqual([{ kind: "good", text: "水饺" }]);
  });

  it("a translation keeps every number, email, link and ID; one that lost any isn't shown", () => {
    expect(keepsFacts("满 60 免运费，微信 amei_88", "Free delivery from $60. WeChat: amei_88")).toBe(true);
    expect(keepsFacts("满 60 免运费", "Free delivery from $80")).toBe(false);
    expect(keepsFacts("e-Transfer 到 pay@example.com，备注订单号", "Send an e-Transfer to pay@exmaple.com with your order number")).toBe(false);
    expect(keepsFacts("12月24日 14:00 截单", "Orders close December 24 at 2 pm")).toBe(true);
    expect(keepsFacts("12月24日 14:00 截单", "Orders close December 25 at 2 pm")).toBe(false);
    expect(keepsFacts("每天 11:00 到次日 02:00", "11 am to 2 am, every day")).toBe(true);
    expect(keepsFacts("每天 11:00 到次日 02:30", "11 am to 2 am, every day")).toBe(false);
    expect(keepsFacts("第 2 件半价", "Half off your second one")).toBe(true);
    expect(keepsFacts("6 寸蛋糕", "6-inch cake")).toBe(true);
    // (how much of it, set apart or not: no ID)
    expect(keepsFacts("五常大米 10kg", "Wuchang rice, 10 kg")).toBe(true);
    expect(keepsFacts("卫生许可 FP-1234", "Health permit 1234")).toBe(false);
    expect(keepsFacts("Two dozen eggs, 24 in all", "两打鸡蛋，一共 24 个")).toBe(true);
    expect(tidySaid("手工水饺 50 个", "  Handmade dumplings,\n50 pieces ")).toBe("Handmade dumplings, 50 pieces");
    expect(tidySaid("第一行\n第二行", "Line one \r\n\r\n\r\n Line two")).toBe("Line one\n\nLine two");
    // (left in Chinese, empty, or run on)
    for (const bad of ["手工水饺 50 个", "", 5, null, `50 ${"dumplings ".repeat(60)}`]) expect(tidySaid("手工水饺 50 个", bad)).toBeNull();
    expect(tidySaid("Sourdough loaf", "Sourdough loaf")).toBeNull();
    expect(tidySaid("Sourdough loaf", "酸种面包")).toBe("酸种面包");
  });

  it("asks a few at a time, the names before what's said of them, each question in one language", () => {
    const many: ShopText[] = [...Array.from({ length: 60 }, (_, at) => ({ kind: "good" as const, text: `水饺第${at}种` })), { kind: "detail", text: "皮薄馅大，".repeat(200) }, { kind: "good", text: "Sourdough loaf" }];
    const asked = questionsOf(many);
    expect(asked.map((one) => one.to)).toEqual(["en", "en", "zh"]);
    for (const one of asked) {
      expect(one.texts.length).toBeLessThanOrEqual(ASK_TEXTS);
      expect(one.texts.length === 1 || one.texts.reduce((sum, { text }) => sum + text.length, 0) <= ASK_CHARS).toBe(true);
    }
    expect(asked[0].texts[0].text).toBe("水饺第0种");
    expect(asked[1].texts.at(-1)!.kind).toBe("detail");
  });

  it("looks up the words on an answer, not its ids, units and codes; and the parts of names said together", () => {
    const texts = textsIn({ id: "a1b2c3", unit: "each", color: "coral", photo: "e6dc90afa82abac74185f94aba9c5699", shop: { name: "阿婆私房菜" }, lines: [{ name: "项链 · 珍珠", qty: 1000 }], areas: ["列治文"], n: 5, none: null });
    expect(texts).toEqual(["阿婆私房菜", "项链 · 珍珠", "项链", "珍珠", "列治文"]);
  });
});

describe("in a line the site makes for somebody (T103)", () => {
  const words: Record<string, string> = {
    "云朵烘焙": "Cloud Bakery", "周日烘焙 · 每周五晚截单": "Sunday bakes · order by Friday night", "北海道吐司": "Hokkaido milk bread", "原味": "Original", "可颂": "Croissants", "中式八球": "Chinese 8-ball",
    "巴斯克蛋糕（6 寸）": "Basque cheesecake, 6 inch", "大": "Large", "Milk Toast": "牛奶吐司", "Cloud Bakery": "云朵烘焙",
  };
  const en = (line: string) => lineIn(line, "en", (text) => words[text]);
  const zh = (line: string) => lineIn(line, "zh", (text) => words[text]);
  it("says the names in it, wherever they stand, and nothing else", () => {
    expect(en("云朵烘焙 · 周日烘焙 · 每周五晚截单 · Put ABC123 in the payment note")).toBe("Cloud Bakery · Sunday bakes · order by Friday night · Put ABC123 in the payment note");
    expect(en("Open now: 周日烘焙 · 每周五晚截单")).toBe("Open now: Sunday bakes · order by Friday night");
    expect(en("Opens at 18:00: 周日烘焙 · 每周五晚截单")).toBe("Opens at 18:00: Sunday bakes · order by Friday night");
    expect(en("北海道吐司 原味 · $9.00 (was $10.00) · 5 h left · 云朵烘焙")).toBe("Hokkaido milk bread Original · $9.00 (was $10.00) · 5 h left · Cloud Bakery");
    expect(en("云朵烘焙 · 北海道吐司, 可颂 and 2 more")).toBe("Cloud Bakery · Hokkaido milk bread, Croissants and 2 more");
    expect(en("云朵烘焙 · Sat Dec 26, 19:00–21:00 · 中式八球")).toBe("Cloud Bakery · Sat Dec 26, 19:00–21:00 · Chinese 8-ball");
    expect(en("巴斯克蛋糕（6 寸） · Tap to review it")).toBe("Basque cheesecake, 6 inch · Tap to review it");
    // (one it doesn't know stays, whole: 大 is a size, and no part of a name)
    expect(en("大米团 · 王*美 joined your group buy")).toBe("大米团 · 王*美 joined your group buy");
    expect(zh("开团了：Milk Toast")).toBe("开团了：牛奶吐司");
    expect(zh("Cloud Bakery · Milk Toast、可颂 等 3 样")).toBe("云朵烘焙 · 牛奶吐司、可颂 等 3 样");
    expect(zh("云朵烘焙 · 点一下写评价")).toBe("云朵烘焙 · 点一下写评价");
  });

  it("asks for a page in the language its browser says, or none", () => {
    expect(["zh-CN,zh;q=0.9,en;q=0.8", "en-CA,en;q=0.9,zh-CN;q=0.8", "fr-CA,fr;q=0.9", "en;q=0.5,zh-TW", "fr,zh;q=0.4,en;q=0.7", "*", "", null].map(askedLang)).toEqual(["zh", "en", "en", "zh", "en", null, null, null]);
  });
});

describe("on the page", () => {
  it("a merchant's words are said in the reader's language, whole or in parts", () => {
    const saying = new Map(Object.entries({ 水饺: "Dumplings", 韭菜: "Chive", "周六 · 两点以后": "Saturday, after two", "Sourdough loaf": "酸种面包" }));
    const en = (text: string) => inLang(text, "en", saying);
    const zh = (text: string) => inLang(text, "zh", saying);
    expect(en("水饺")).toBe("Dumplings");
    expect(en("水饺 · 韭菜")).toBe("Dumplings · Chive");
    expect(en("水饺 · 周六 · 两点以后 · 门口")).toBe("Dumplings · Saturday, after two · 门口");
    expect([en("馄饨"), en("Sourdough loaf")]).toEqual(["馄饨", "Sourdough loaf"]);
    expect([zh("水饺 · 韭菜"), zh("Sourdough loaf")]).toEqual(["水饺 · 韭菜", "酸种面包"]);
  });
});

// ---------- the Worker ----------

let nth = 0;
async function call<T>(method: "GET" | "POST", path: string, session?: string, body?: unknown, more: Record<string, string> = {}): Promise<{ status: number; data: T }> {
  const headers = new Headers({ "cf-connecting-ip": `198.18.7.${++nth}`, ...more });
  if (session) headers.set("authorization", `Bearer ${session}`);
  if (body !== undefined) headers.set("content-type", "application/json");
  const res = await worker.fetch(new Request(`https://changle.ca/tuan/api${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }), env);
  return { status: res.status, data: (await res.json()) as T };
}
async function shop(more: Record<string, unknown> = {}, name = "阿婆私房菜"): Promise<{ slug: string; id: string; shopId: string }> {
  const slug = `granny-${makeCode(Math.random, 8, true)}`;
  const made = await call<Made>("POST", "/admin/shops", SESSION.owner, { slug, name, contact: "微信 granny_88", pay: "e-Transfer: pay@example.com", members: ["leader@example.com"] });
  expect(made.status).toBe(200);
  const offer = await call<Made>("POST", `/my/shops/${slug}/offers`, SESSION.leader, { ...offerDoc(Date.now() + DAY), ...more });
  expect(offer.status, JSON.stringify(offer.data)).toBe(201);
  const row = await env.DB.prepare("SELECT id FROM shops WHERE slug = ?").bind(slug).first<{ id: string }>();
  return { slug, id: offer.data.id, shopId: row!.id };
}
/** A stand-in for the translator: English for a Chinese text is "EN" and what it must keep, and the other way round. */
const facts = (text: string) => (text.match(/[\w.+-]+@[\w.-]+|[A-Za-z]+_\d+|\d+(?:[.:]\d+)*/g) ?? []).join(" ");
const told: { to: string; texts: string[]; known: string[] }[] = [];
const speak = (text: string, to: string) => (to === "en" ? `Said (${Array.from(text).length}) ${facts(text)}`.trim() : `中文 ${text.length} ${facts(text)}`.trim());
const stand: typeof translateWords = async (_key, _shop, to, texts, known) => {
  told.push({ to, texts: texts.map((one) => one.text), known: Object.keys(known) });
  return texts.map((one) => tidySaid(one.text, speak(one.text, to)));
};
const withKey = { ...env, ANTHROPIC_API_KEY: "test" } as Env;
const due = async (shopId: string) => (await env.DB.prepare("SELECT at, busy FROM words_due WHERE shop_id = ?").bind(shopId).first<{ at: number; busy: number }>()) ?? null;

describe("商家的话，两种语言: the Worker", () => {
  it("says a shop's words once, and every answer to a buyer brings the ones on it; its own wording stays", async () => {
    const at = await shop();
    // (saved: due; with no key nothing is asked, and its page is as it was written)
    expect(await due(at.shopId)).not.toBeNull();
    expect((await call<ShopPage & Worded>("GET", `/shops/${at.slug}`)).data.saying).toBeUndefined();
    await sayWords(withKey, at.shopId, Date.now(), stand);
    expect(told.flatMap((one) => one.texts)).toContain("阿婆私房菜");
    expect(await due(at.shopId)).toBeNull();
    const page = (await call<ShopPage & Worded>("GET", `/shops/${at.slug}`)).data;
    expect(page.shop.name).toBe("阿婆私房菜");
    expect(page.saying).toMatchObject({ 阿婆私房菜: "Said (5)", "微信 granny_88": "Said (12) granny_88" });
    const offer = (await call<OfferPage & Worded>("GET", `/offers/${at.id}`)).data;
    const rice = offer.items.find((item) => item.name.startsWith("五常大米"))!;
    expect(offer.saying![rice.name]).toBe(speak(rice.name, "en"));
    for (const point of offer.points) expect(offer.saying![point.name]).toBe(speak(point.name, "en"));
    // an order's page too, its lines named as they were ordered
    const placed = await call<OrderPage & Worded>("POST", `/offers/${at.id}/orders`, undefined, { key: makeCode(Math.random, 24), name: "王阿姨", phone: "604-555-0134", how: "pickup", pickupId: offer.points[0].id, lines: [{ itemId: rice.id, qty: 1000 }] });
    expect(placed.status).toBe(201);
    expect(placed.data.saying![rice.name]).toBe(speak(rice.name, "en"));
    // (nobody's name, number or note is ever among the shop's words)
    expect(JSON.stringify(told)).not.toMatch(/王阿姨|5550134/);

    // nothing new: nothing asked
    const before = told.length;
    await env.DB.prepare("INSERT INTO words_due (shop_id, at) VALUES (?, 1)").bind(at.shopId).run();
    await sayWords(withKey, at.shopId, Date.now(), stand);
    expect(told.length).toBe(before);
    expect(await due(at.shopId)).toBeNull();

    // the shop reads them through, and puts one its own way
    const list = (await call<WordsPage>("GET", `/my/shops/${at.slug}/words`, SESSION.leader)).data;
    expect(list.name).toBe("阿婆私房菜");
    expect(list.words.find((one) => one.kind === "shop")).toEqual({ kind: "shop", text: "阿婆私房菜", said: "Said (5)", own: false, waits: false });
    const saved = await call<WordsPage>("POST", `/my/shops/${at.slug}/words`, SESSION.leader, { text: "阿婆私房菜", said: " Granny's  Kitchen " });
    expect(saved.data.words.find((one) => one.kind === "shop")).toMatchObject({ said: "Granny's Kitchen", own: true });
    expect((await call<ShopPage & Worded>("GET", `/shops/${at.slug}`)).data.saying!["阿婆私房菜"]).toBe("Granny's Kitchen");
    await env.DB.prepare("INSERT INTO words_due (shop_id, at) VALUES (?, 1)").bind(at.shopId).run();
    await sayWords(withKey, at.shopId, Date.now(), stand);
    expect((await call<ShopPage & Worded>("GET", `/shops/${at.slug}`)).data.saying!["阿婆私房菜"]).toBe("Granny's Kitchen");
    // …and back to the translation: due again
    const back = await call<WordsPage>("POST", `/my/shops/${at.slug}/words`, SESSION.leader, { text: "阿婆私房菜", said: "" });
    expect(back.data.words.find((one) => one.kind === "shop")).toMatchObject({ said: "", own: false, waits: true });
    expect(await due(at.shopId)).not.toBeNull();
    // not a text of the shop's, not its people
    expect((await call<ApiError>("POST", `/my/shops/${at.slug}/words`, SESSION.leader, { text: "别的话", said: "Other" })).status).toBe(404);
    expect((await call<ApiError>("GET", `/my/shops/${at.slug}/words`, SESSION.visitor)).status).toBe(403);
  });

  it("a long description's start is found too, and names already said are passed on with what's said of them", async () => {
    const long = `五常大米 10kg，${"东北黑土地里长的，煮出来又香又软。".repeat(12)}`;
    const doc = offerDoc(Date.now() + DAY) as { items: Record<string, unknown>[] };
    const at = await shop({ items: doc.items.map((item, n) => (n ? item : { ...item, detail: long })) });
    await sayWords(withKey, at.shopId, Date.now(), stand);
    const row = await env.DB.prepare("SELECT said FROM words WHERE shop_id = ? AND src = ?").bind(at.shopId, startOf(long)).first<{ said: string }>();
    expect(row?.said).toBe(speak(long, "en"));
    // a word on it later: asked with what the rice is called already
    await env.DB.prepare("UPDATE offers SET note = '五常大米 10kg 这周到' WHERE id = ?").bind(at.id).run();
    await env.DB.prepare("INSERT INTO words_due (shop_id, at) VALUES (?, 1)").bind(at.shopId).run();
    told.length = 0;
    await sayWords(withKey, at.shopId, Date.now(), stand);
    expect(told).toEqual([{ to: "en", texts: ["五常大米 10kg 这周到"], known: ["五常大米 10kg"] }]);
  });

  it("an answer that doesn't line up is asked again in halves; one that fails is left for later; and a day has its limit", async () => {
    const at = await shop();
    let asked = 0;
    const odd: typeof translateWords = async (key, about, to, texts, known) => {
      asked++;
      if (texts.length > 3) throw new Error("claude: invalid translation");
      return stand(key, about, to, texts, known);
    };
    await sayWords(withKey, at.shopId, Date.now(), odd);
    expect(asked).toBeGreaterThan(3);
    expect((await call<ShopPage & Worded>("GET", `/shops/${at.slug}`)).data.saying).toMatchObject({ 阿婆私房菜: "Said (5)" });
    // the network down: due still, and left alone a while
    const other = await shop();
    const now = Date.now();
    await sayWords(withKey, other.shopId, now, async () => { throw new Error("claude 529"); });
    expect((await due(other.shopId))!.busy).toBeGreaterThan(now + 20 * 60_000);
    told.length = 0;
    await sayWords(withKey, other.shopId, now + 60_000, stand);
    expect(told).toEqual([]);
    await sayWords(withKey, other.shopId, now + 40 * 60_000, stand);
    expect(told.length).toBeGreaterThan(0);
  });

  it("home and the search bring each shop's own words, and a word typed in the other language finds them", async () => {
    const at = await shop({}, "双城小厨");
    await sayWords(withKey, at.shopId, Date.now(), stand);
    await call("POST", `/my/shops/${at.slug}/words`, SESSION.leader, { text: "双城小厨", said: "Twin City Kitchen" });
    const home = (await call<HomePage & Worded>("GET", "/home")).data;
    expect(home.shops.some((one) => one.slug === at.slug)).toBe(true);
    expect(home.saying!["双城小厨"]).toBe("Twin City Kitchen");
    // (another shop's wording for the same name isn't this one's)
    const twin = await shop({}, "双城小厨");
    await call("POST", `/my/shops/${twin.slug}/words`, SESSION.leader, { text: "双城小厨", said: "Another Kitchen" });
    expect((await call<ShopPage & Worded>("GET", `/shops/${twin.slug}`)).data.saying!["双城小厨"]).toBe("Another Kitchen");
    expect((await call<ShopPage & Worded>("GET", `/shops/${at.slug}`)).data.saying!["双城小厨"]).toBe("Twin City Kitchen");
    const rice = (await call<OfferPage>("GET", `/offers/${at.id}`)).data.items.find((item) => item.name.startsWith("五常大米"))!;
    await call("POST", `/my/shops/${at.slug}/words`, SESSION.leader, { text: rice.name, said: "Wuchang fragrant rice 10kg" });
    const found = (await call<SearchPage & Worded>("GET", "/search?q=fragrant%20rice")).data;
    expect(found.goods.some((good) => good.offerId === at.id && good.id === rice.id)).toBe(true);
  });

  it("the ten minutes' round takes the shops that waited longest, live ones only", async () => {
    const at = await shop();
    await env.DB.prepare("UPDATE words_due SET at = 2 WHERE shop_id = ?").bind(at.shopId).run();
    const quiet = await shop();
    await env.DB.prepare("UPDATE shops SET status = 'paused' WHERE id = ?").bind(quiet.shopId).run();
    await env.DB.prepare("UPDATE words_due SET at = 1 WHERE shop_id = ?").bind(quiet.shopId).run();
    let asked = 0;
    const fetched = vi.spyOn(globalThis, "fetch").mockImplementation(async (_url, init) => {
      asked++;
      const { messages } = JSON.parse(String(init?.body)) as { messages: { content: { text: string }[] }[] };
      const { texts } = JSON.parse(messages[0].content[0].text) as { texts: { text: string }[] };
      const said = texts.map(({ text }) => speak(text, langOf(text) === "zh" ? "en" : "zh"));
      return Response.json({ content: [{ type: "text", text: JSON.stringify({ said }) }] });
    });
    try {
      await sayDue(withKey, Date.now(), 1);
    } finally {
      fetched.mockRestore();
    }
    expect(asked).toBeGreaterThan(0);
    expect(await due(at.shopId)).toBeNull();
    expect(await due(quiet.shopId)).not.toBeNull();
    expect((await call<ShopPage & Worded>("GET", `/shops/${at.slug}`)).data.saying).toMatchObject({ 阿婆私房菜: "Said (5)" });
  });

  it("a link's card and a calendar's event are said to whoever asked for them; nobody said: both names", async () => {
    const at = await shop();
    await sayWords(withKey, at.shopId, Date.now(), stand);
    await call("POST", `/my/shops/${at.slug}/words`, SESSION.leader, { text: "阿婆私房菜", said: "Granny's Kitchen" });
    const card = async (path: string, reads?: string) => {
      const res = await worker.fetch(new Request(`https://changle.ca/tuan${path}`, { headers: { "cf-connecting-ip": "198.51.109.7", ...(reads ? { "accept-language": reads } : {}) } }), env);
      const html = await res.text();
      return { title: /<title>([^<]*)<\/title>/.exec(html)?.[1].replaceAll("&#39;", "'"), says: /<meta property="og:description" content="([^"]*)"/.exec(html)?.[1], found: /"alternateName":"([^"]*)"/.exec(html)?.[1] };
    };
    const site = "温村好物 Van Finds";
    expect((await card(`/s/${at.slug}`, "en-CA,en;q=0.9")).title).toBe(`Granny's Kitchen · ${site}`);
    expect((await card(`/s/${at.slug}`, "zh-CN,zh;q=0.9,en;q=0.5")).title).toBe(`阿婆私房菜 · ${site}`);
    expect(await card(`/s/${at.slug}`)).toMatchObject({ title: `阿婆私房菜 Granny's Kitchen · ${site}`, found: "Granny's Kitchen" });
    const offer = (await call<OfferPage & Worded>("GET", `/offers/${at.id}`)).data;
    const theirs = await card(`/t/${at.id}`, "en");
    expect(theirs.title).toBe(`${offer.saying![offer.offer.title]} · Granny's Kitchen · ${site}`);
    expect(theirs.says).not.toMatch(/\p{Script=Han}/u);
    const rice = offer.items.find((item) => item.name.startsWith("五常大米"))!;
    expect((await card(`/t/${at.id}/${rice.id}`, "en")).title).toBe(`${[rice.name, rice.variant].filter(Boolean).map((one) => offer.saying![one] ?? one).join(" · ")} · Granny's Kitchen · ${site}`);
    expect((await card(`/t/${at.id}/${rice.id}`)).title).toContain(rice.name);

    // its bookings' calendar file, in the language of whoever took it
    const plan = { on: true, unit: "table", shared: 0, kinds: [{ id: "round", name: "大圆桌", note: "", count: 2, price: null, seats: 10, minutes: null }], week: Array.from({ length: 7 }, () => ({ from: 0, to: 1440 })), shut: [], step: 30, least: 60, most: 240, lead: 0, ahead: 14, hold: 15, gap: 0, ask: false, live: false, line: false, address: "", note: "" };
    expect((await call("POST", `/my/shops/${at.slug}/booking`, SESSION.leader, plan)).status).toBe(200);
    await sayWords(withKey, at.shopId, Date.now(), stand);
    const from = Math.ceil((Date.now() + DAY) / 1_800_000) * 1_800_000;
    const event = async (lang: string) => /SUMMARY:(.*)\r/.exec(await (await worker.fetch(new Request(`https://changle.ca/tuan/api/shops/${at.slug}/booking.ics?at=${from}&end=${from + 3_600_000}&kind=round&lang=${lang}`), env)).text())?.[1];
    expect(await event("en")).toBe("Granny's Kitchen · Said (3)");
    expect(await event("zh")).toBe("阿婆私房菜 · 大圆桌");
  });
});
