// A whole pick from what someone types to the list they get, in a made-up Greater Vancouver that answers
// like Google (fixtures/vancouver.ts). Steve's own three, from 2026-12-21, and what's around them.
import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { CUISINES, MENU, SEARCHES_PER_PICK, areaOf, cityOf, cleanLimits, intentAt, mergeLimits, readLine, vancouverMs, vancouverWall, type Center, type CuisineId, type Limits, type RangeId } from "../src/engine";
import { MAX_SEARCHES } from "../src/room/protocol";
import { Room } from "../src/room/room";
import { digGoogle, searchGoogle } from "../src/server/places";
import { SPOTS, fakeGoogle, spot, type Spot } from "./fixtures/vancouver";

const realFetch = globalThis.fetch;
afterEach(() => void (globalThis.fetch = realFetch));

const at = (d: number, h: number, m = 0) => vancouverMs({ y: 2026, m: 12, d }, h * 60 + m);
/** Monday 2026-12-21, 11:16 pm: when his first screenshots were taken. */
const LATE = at(21, 23, 16);
/** Around Brentwood in Burnaby, where they were. */
const HERE: Center = { lat: 49.2655, lng: -122.9905 };
const ME = "aaaaaaaa";
const KEY = "aaaaaaaa-key-long-enough";

function phone(start = LATE, from: Center = HERE, spots: Spot[] = SPOTS) {
  let now = start;
  const google = fakeGoogle(() => now, spots);
  globalThis.fetch = google.fetch;
  const room = Room.create("1234", { now: () => now, random: () => 0 }, { host: ME, center: from, range: "drive10", demo: false });
  /** As the home page does it: the line read on the phone, the choices it doesn't mention left as they are. */
  const choices = (line: string, limits: Partial<Limits> = {}, range: RangeId = "drive10") => {
    const i = readLine(line, now);
    const area = areaOf(i.hood);
    return {
      center: area ? { lat: area.lat, lng: area.lng, label: area.en } : from,
      range: i.range ?? (area ? ("area" as const) : range),
      at: intentAt(i, now),
      occasion: i.occasion ?? ("casual" as const),
      likes: i.likes ?? [],
      bans: i.bans ?? [],
      words: i.words,
      has: i.has,
      limits: i.limits ? mergeLimits([cleanLimits(limits), i.limits]) : limits,
      lang: "zh" as const,
    };
  };
  const search = async () => {
    const want = room.flush().want;
    if (want?.k !== "search" && want?.k !== "dig") throw new Error("no search");
    google.asked.length = 0;
    const o = { ...want, random: () => 0.4 };
    if (want.k === "dig") room.dug(await digGoogle("KEY", want.center, want.range, want.lang, want.leads, want.known, o), want.run);
    else {
      const got = await searchGoogle("KEY", want.center, want.range, want.lang, o);
      room.found(got.places, want.run, got);
    }
    // One more, only when nothing they want is inside.
    assert.ok(google.asked.length <= SEARCHES_PER_PICK + (want.k === "search" && google.asked.some((a) => a.box === undefined) ? 1 : 0), `${google.asked.length} searches`);
    return room.view(ME);
  };
  return {
    room,
    google,
    choices,
    search,
    say: async (line: string, limits?: Partial<Limits>, range?: RangeId) => {
      assert.ok(room.ask(ME, KEY, choices(line, limits, range)), "asked");
      assert.equal(room.st.phase, "finding", "the search is already running");
      return search();
    },
    later: (ms: number) => (now += ms),
    now: () => now,
  };
}
const list = (v: Awaited<ReturnType<ReturnType<typeof phone>["say"]>>) => v.cards.map((c) => `${c.wanted ? "♥" : "·"} ${c.place.name} [${c.door}]`);

test("附近的川菜, at 11:16 pm: the Sichuan places come first though they're closed, saying so; no bowling alley (Steve, 2026-12-21)", async () => {
  const s = phone();
  const v = await s.say("附近的川菜");
  assert.equal(v.phase, "cards");
  const wanted = v.cards.filter((c) => c.wanted);
  assert.deepEqual(wanted.map((c) => c.place.name).sort(), ["Chili Garden 川味园", "Red Lantern Kitchen", "Shu Yuan Szechuan House 蜀园", "Yu Xiang Hunan"], list(v).join("\n"));
  assert.deepEqual(v.cards.slice(0, 4).map((c) => c.wanted), [true, true, true, true], "before anything else");
  for (const c of wanted) {
    assert.equal(c.door, "closed");
    assert.equal(c.opensAt, at(22, 11), "tomorrow at 11");
    assert.equal(c.wait.level, 0);
  }
  // What's still open is there for whoever changes their mind; nothing else that's shut is.
  const others = v.cards.filter((c) => !c.wanted);
  assert.ok(others.length > 0);
  assert.ok(others.every((c) => c.door === "open"), list(v).join("\n"));
  assert.ok(!v.cards.some((c) => /Lanes|Grocery/.test(c.place.name)), "a bowling alley and a supermarket aren't places to eat");
  // Photos are asked for what they'll see first.
  assert.deepEqual(new Set(s.room.st.featured), new Set(wanted.map((c) => c.place.id)));
  // One tap: tomorrow's lunch instead. The same places, open then, and Google isn't asked again.
  assert.equal(v.better, at(22, 12));
  s.google.asked.length = 0;
  s.room.handle(ME, { t: "when", at: v.better });
  const lunch = s.room.view(ME);
  assert.equal(lunch.phase, "cards");
  assert.equal(lunch.better, null);
  assert.ok(lunch.cards.filter((c) => c.wanted).every((c) => c.door === "open" && c.closesAt));
  assert.equal(s.google.asked.length, 0);
  assert.equal(lunch.searchesLeft, MAX_SEARCHES - 1);
});

test("随便，帮我挑 never sends anyone to a closed door: something open, or the vote", async () => {
  const s = phone();
  const v = await s.say("附近的川菜");
  s.room.handle(ME, { t: "ballot", approve: [], veto: null, done: true });
  const tied = s.room.st.result!.tied;
  assert.ok(tied.length > 0);
  for (const id of tied) assert.equal(v.cards.find((c) => c.place.id === id)!.door, "open");
  // But whoever votes for a closed one gets it: it's for tomorrow, and the result says so.
  const t = phone();
  const w = await t.say("附近的川菜");
  t.room.handle(ME, { t: "ballot", approve: [w.cards[0].place.id], veto: null, done: true });
  const won = t.room.view(ME);
  assert.equal(won.phase, "result");
  assert.equal(won.winner?.place.id, w.cards[0].place.id);
  assert.equal(won.winner?.door, "closed");
  assert.equal(won.winner?.opensAt, at(22, 11));
});

test("周六晚上在richmond跟朋友吃自助烤肉: every place is in Richmond, all-you-can-eat barbecue first (Steve, 2026-12-21)", async () => {
  // His phone still had 不限距离 from the time before: naming Richmond means Richmond.
  const s = phone(at(21, 23, 19));
  const v = await s.say("周六晚上在richmond跟朋友吃自助烤肉", {}, "any");
  assert.equal(v.at, at(26, 18, 30));
  assert.equal(v.area, "Richmond");
  assert.equal(v.range, "area");
  assert.equal(v.occasion, "friends");
  assert.equal(v.words, "自助烤肉");
  for (const c of v.cards) assert.equal(cityOf(c.place.address), "richmond", `${c.place.name}, ${c.place.address}`);
  assert.deepEqual(v.cards.slice(0, 2).map((c) => c.place.name).sort(), ["Han River Korean BBQ", "K-Grill All You Can Eat"], list(v).join("\n"));
  assert.deepEqual(v.cards.filter((c) => c.wanted).map((c) => c.place.name).slice(2).sort(), ["Richmond Sushi Buffet", "Seoul Charcoal House"], "then what is half of it");
  // The better-rated one across the river stays there.
  assert.ok(!v.cards.some((c) => /Marpole|Daebak/.test(c.place.name)));
});

test("周六晚上richmond吃火锅: in Richmond, open on Saturday night first; the lunch-only one says it's shut then (Steve, 2026-12-21)", async () => {
  const s = phone(at(21, 23, 22));
  const v = await s.say("周六晚上richmond吃火锅", {}, "any");
  const wanted = v.cards.filter((c) => c.wanted);
  assert.deepEqual(wanted.map((c) => [c.place.name, c.door]), [["Dragon Boat Hot Pot 龙船火锅", "open"], ["Copper Pot 铜锅涮肉", "open"], ["Morning Steam Pot 晨火锅", "closed"]], list(v).join("\n"));
  assert.equal(wanted[2].opensAt, at(27, 11), "Sunday");
  for (const c of v.cards) assert.equal(cityOf(c.place.address), "richmond", c.place.name);
  assert.ok(wanted.every((c) => c.at === at(26, 18, 30)));
});

test("a food nobody has a word for is searched for as typed, and what Google answers comes first", async () => {
  const s = phone(at(22, 19));
  const v = await s.say("列治文小龙虾");
  assert.equal(v.words, "小龙虾");
  assert.equal(v.cards[0].place.name, "Crawdaddy 虾掌门", list(v).join("\n"));
  assert.ok(s.google.asked.some((a) => a.words === "小龙虾"));
  // A place by its name, wherever its stars put it.
  const t = phone(at(22, 19));
  const w = await t.say("Richmond 蜀香人");
  assert.equal(w.cards[0].place.name, "Shu Xiang Ren 蜀香人", list(w).join("\n"));
});

test("nothing wanted inside what they asked for: the nearest outside it, marked, never something else instead", async () => {
  const s = phone(at(22, 19), { lat: 49.2606, lng: -123.246 });
  const v = await s.say("附近吃火锅", {}, "walk10");
  const wanted = v.cards.filter((c) => c.wanted);
  assert.ok(wanted.length > 0, list(v).join("\n"));
  assert.ok(wanted.every((c) => c.place.far));
  assert.equal(wanted[0].place.name, "Robson Hot Pot House", "the nearest");
  assert.ok(v.cards.filter((c) => !c.wanted).every((c) => !c.place.far));
  // In a city with none of it: the nearest city's.
  const t = phone(at(22, 19));
  const w = await t.say("兰里吃韩国烤肉");
  const first = w.cards.filter((c) => c.wanted);
  assert.deepEqual(first.map((c) => [c.place.name, c.place.far]).slice(0, 1), [["Surrey K-Town BBQ", true]], list(w).join("\n"));
});

test("清真火锅: halal counts for the whole pick; what someone can't eat goes with the line", async () => {
  const s = phone(at(22, 19));
  const v = await s.say("温哥华 清真 面", { allergies: { peanut: "severe" } });
  assert.equal(v.you.limits?.halal, true);
  assert.equal(v.you.limits?.allergies.peanut, "severe");
  assert.equal(v.cards[0].place.name, "Halal Corner Lanzhou", list(v).join("\n"));
  assert.equal(v.cards[0].place.halal, "yes");
});

test("周六晚上richmond好停车的火锅: the one with a free lot comes first and says so; the same search answers it", async () => {
  const s = phone(at(21, 23, 22));
  await s.say("周六晚上richmond吃火锅");
  // The same food, place and time, and somewhere to leave the car: no new search, another order.
  assert.ok(s.room.ask(ME, KEY, s.choices("周六晚上richmond好停车的火锅")));
  assert.equal(s.room.st.searches, 1);
  const v = s.room.view(ME);
  assert.deepEqual(v.has, ["parking"]);
  const wanted = v.cards.filter((c) => c.wanted);
  assert.deepEqual(wanted.map((c) => c.place.name), ["Copper Pot 铜锅涮肉", "Dragon Boat Hot Pot 龙船火锅", "Morning Steam Pot 晨火锅"], "a meter is less than a free lot; closed goes last all the same");
  assert.deepEqual(wanted.map((c) => c.has), [["parking"], ["parking"], undefined]);
  assert.deepEqual(wanted[0].place.traits?.parking, ["freeLot", "paidStreet"]);
  // A new meal at the table asks for nothing yet.
  s.room.handle(ME, { t: "ballot", approve: [wanted[0].place.id], veto: null, done: true });
  s.room.handle(ME, { t: "again" });
  assert.deepEqual(s.room.view(ME).has, []);
});

test("another line at the same table: the code stays, the same question costs nothing, and it stops at the table's searches", async () => {
  const s = phone();
  await s.say("附近的川菜");
  assert.equal(s.room.st.searches, 1);
  // Back home, ↑ again with the same line: the same places, no new search.
  assert.ok(s.room.ask(ME, KEY, s.choices("附近的川菜")));
  assert.equal(s.room.st.phase, "cards");
  assert.equal(s.room.flush().want?.k, "details");
  assert.equal(s.room.st.searches, 1);
  for (const line of ["周六晚上richmond吃火锅", "明天中午温哥华吃面", "列治文小龙虾"]) await s.say(line);
  assert.equal(s.room.st.searches, MAX_SEARCHES);
  assert.equal(s.room.ask(ME, KEY, s.choices("素里吃印度菜")), false, "out of searches: the page opens another table");
  assert.equal(s.room.view(ME).words, "小龙虾", "and this one stays as it was");
  // Someone else's table, or one with friends at it, isn't theirs to start over.
  const t = phone();
  assert.equal(t.room.ask("bbbbbbbb", "bbbbbbbb-key-long-enough", t.choices("火锅")), false);
  await t.say("附近的川菜");
  assert.ok(t.room.join("bbbbbbbb", "bbbbbbbb-key-long-enough", { lang: "zh" }));
  assert.equal(t.room.ask(ME, KEY, t.choices("火锅")), false);
  assert.equal(t.room.ask(ME, "somebody-elses-key-here", t.choices("火锅")), false);
});

test("a meal decided, then another line at the same table: the first one can still be rated", async () => {
  const s = phone(at(22, 19));
  const v = await s.say("Richmond 吃火锅");
  const first = v.cards[0].place.id;
  assert.ok(s.room.join(ME, KEY, { lang: "zh" }));
  s.room.handle(ME, { t: "ballot", approve: [first], veto: null, done: true });
  assert.equal(s.room.view(ME).result?.winner, first);
  await s.say("附近的川菜");
  assert.deepEqual(s.room.rate(ME, { overall: "up", liked: true, wait: 0 }), { status: "new", winner: first });
});

test("an older search that answers late doesn't land on a newer question", async () => {
  const s = phone();
  assert.ok(s.room.ask(ME, KEY, s.choices("附近的川菜")));
  const old = s.room.flush().want!;
  assert.ok(s.room.ask(ME, KEY, s.choices("周六晚上richmond吃火锅")));
  assert.equal(old.k, "search");
  if (old.k !== "search") return;
  const got = await searchGoogle("KEY", old.center, old.range, old.lang, old);
  s.room.found(got.places, old.run, got);
  assert.equal(s.room.st.phase, "finding", "still waiting for the hot pot");
  s.room.fail("searchFailed", old.run);
  assert.equal(s.room.st.phase, "finding");
  const v = await s.search();
  assert.equal(v.area, "Richmond");
});

test("friends who come to a table opened by a line vote with the rest; back to round 1 keeps the line's picks", async () => {
  const s = phone(at(22, 19));
  const v = await s.say("Richmond 吃火锅");
  assert.equal(v.direct, true);
  assert.ok(s.room.join(ME, KEY, { lang: "zh" }), "the phone that asked, connecting");
  assert.ok(s.room.join("bbbbbbbb", "bbbbbbbb-key-long-enough", { lang: "zh" }));
  s.room.handle("bbbbbbbb", { t: "limits", limits: { allergies: {}, custom: [], halal: false, vegetarian: false, budget: 0 } });
  const id = v.cards[0].place.id;
  s.room.handle(ME, { t: "ballot", approve: [id], veto: null, done: false });
  s.room.handle("bbbbbbbb", { t: "ballot", approve: [id], veto: null, done: false });
  assert.deepEqual(s.room.view(ME).match, [id]);
  s.room.handle(ME, { t: "back", phase: "cards" });
  assert.equal(s.room.st.phase, "mood");
  assert.deepEqual(s.room.view(ME).you.mood, { hotpot: "like" });
  assert.equal(s.room.view(ME).direct, false);
  // Changed their mind there: the line's words no longer count.
  s.room.handle(ME, { t: "mood", picks: { sichuan: "like" }, done: true });
  s.room.handle("bbbbbbbb", { t: "mood", picks: {}, done: true });
  const next = await s.search();
  assert.equal(next.words, null);
  assert.ok(!s.google.asked.some((a) => a.words === "火锅"));
  assert.equal(next.cards[0].place.name, "Shu Xiang Ren 蜀香人", list(next).join("\n"));
});

test("every hour of the week, everywhere: never a place outside, never a closed one before an open one of the same kind", async () => {
  const lines = ["附近的川菜", "列治文火锅", "温哥华 约会 意大利菜", "本拿比 随便", "素里印度菜", "UBC 拉面", "北温", "兰里 brunch", "Metrotown 寿司", "高贵林 饺子", "白石 海鲜", "韩国街 韩餐"];
  for (let h = 0; h < 7 * 24; h += 5) {
    const start = at(21, 0) + h * 3600_000 + 7 * 60_000;
    const line = lines[h % lines.length];
    const s = phone(start);
    const v = await s.say(line);
    const where = `${line} at ${vancouverWall(start).toISOString().slice(0, 16)}`;
    assert.equal(v.phase, "cards", `${where}: ${v.error}`);
    const order = v.cards.map((c) => [c.wanted ? 0 : 1, c.place.named ? 0 : 1, c.place.far ? 1 : 0, c.door === "closed" ? 2 : c.door === "closing" ? 1 : 0]);
    for (let i = 1; i < order.length; i++) {
      const cmp = order[i].map((x, k) => x - order[i - 1][k]).find((d) => d !== 0) ?? 0;
      assert.ok(cmp >= 0, `${where}\n${list(v).join("\n")}`);
    }
    const city = areaOf(v.area)?.cities;
    if (city) for (const c of v.cards.filter((c) => !c.place.far)) assert.ok(city.includes(cityOf(c.place.address)!), `${where}: ${c.place.address}`);
    for (const c of v.cards) {
      if (c.door === "closed") assert.ok(!c.opensAt || c.opensAt > start, where);
      else assert.equal(c.opensAt, undefined, where);
    }
    // Whatever: always somewhere they can walk into, when anywhere is.
    s.room.handle(ME, { t: "ballot", approve: [], veto: null, done: true });
    const open = v.cards.filter((c) => c.door === "open" || c.door === "unknown").map((c) => c.place.id);
    if (open.length) assert.ok(s.room.st.result!.tied.every((id) => open.includes(id)), where);
  }
});

/** The menu's 中餐 at one tap, in West Vancouver tomorrow at 18:30, from an iPhone, up to $35 a person. */
const ALL_CHINESE: CuisineId[] = MENU.filter((c) => CUISINES[c].group === "chinese");
const many = (n: number, make: (i: number) => Spot) => Array.from({ length: n }, (_, i) => make(i));

test("明晚西温中餐: every Chinese place in West Vancouver, though all of downtown is more popular and in the same circle (Steve, 2026-12-22)", async () => {
  const downtown = many(40, (i) => spot(`Downtown Dragon ${i} 龙${i}号`, "chinese_restaurant", [49.281 + (i % 8) * 0.0012, -123.135 + (i % 5) * 0.003], `${900 + i} Robson St, Vancouver`, 4.6, 3000 + i, "chinese 中餐 hot pot"));
  const rice = ["The rice noodles were great", "Loved the beef noodle soup and the sour cabbage fish", "Cold noodles, so good"];
  const west = [
    // Everything Google calls it but what it is: a tea house.
    spot("Old Cai Chinese Kitchen", "chinese_restaurant", [49.3281, -123.155], "1400 Marine Dr, West Vancouver", 4.3, 700, "chinese noodles", { types: ["noodle_shop", "tea_house", "dumpling_restaurant", "hot_pot_restaurant", "chinese_restaurant", "restaurant"], said: rice }),
    // Only a hot pot place to Google.
    spot("Great Way Hot Pot", "hot_pot_restaurant", [49.3262, -123.139], "700 Main St, West Vancouver", 4.7, 450, "hot pot", { types: ["restaurant"], price: [15, 25] }),
    // Nothing but a restaurant, with a Chinese name.
    spot("Moon Coop 月亮小馆", "restaurant", [49.3277, -123.1531], "1350 Marine Dr, West Vancouver", 4.9, 300, "chinese"),
    spot("Bowl Full", "chinese_restaurant", [49.3285, -123.163], "1800 Marine Dr, West Vancouver", 4.6, 520, "chinese", { said: rice }),
    spot("Ginger Garden 西溫小廚", "chinese_restaurant", [49.3283, -123.1568], "1500 Marine Dr, West Vancouver", 4.2, 90, "chinese", { types: ["cantonese_restaurant", "restaurant"] }),
    spot("Long's Chinese Restaurant", "chinese_restaurant", [49.3345, -123.181], "2400 Marine Dr, West Vancouver", 4.1, 150, "chinese"),
    spot("Ferry Chinese Restaurant", "chinese_restaurant", [49.3736, -123.274], "6600 Royal Ave, West Vancouver", 4.2, 180, "chinese"),
    spot("Gold Banquet Hall 金宴", "chinese_restaurant", [49.3302, -123.17], "2100 Marine Dr, West Vancouver", 4.5, 900, "chinese", { price: [60, 90] }),
  ];
  const s = phone(at(22, 23, 34), HERE, [...downtown, ...west]);
  const start = async (label: string, liked: CuisineId[], budget = 35) => {
    const a = areaOf(label)!;
    assert.ok(s.room.ask(ME, KEY, { center: { lat: a.lat, lng: a.lng, label }, range: "area", at: at(23, 18, 30), occasion: "casual", likes: liked, bans: [], limits: { budget }, lang: "zh" }));
    return s.search();
  };
  const v = await start("West Vancouver", ALL_CHINESE);
  assert.deepEqual(v.cards.map((c) => c.place.name).sort(), west.slice(0, 7).map((x) => x.name).sort(), list(v).join("\n"));
  assert.ok(v.cards.every((c) => c.wanted));
  // The ones more people go to first, not the one with the most stars.
  assert.deepEqual(v.cards.slice(-3).map((c) => c.place.name).sort(), ["Ferry Chinese Restaurant", "Ginger Garden 西溫小廚", "Long's Chinese Restaurant"]);
  assert.equal(v.left, "none", "and it knows that's all of them");
  assert.deepEqual([v.overBudget, v.wantedOver], [1, 1], "the banquet hall is over the budget");
  assert.ok(s.google.asked.length <= SEARCHES_PER_PICK);
  // What each of them is: not a café, not an HK café because Google fills a search for those with what there is.
  const is = Object.fromEntries(v.cards.map((c) => [c.place.name, c.place.cuisine]));
  assert.deepEqual([is["Old Cai Chinese Kitchen"], is["Great Way Hot Pot"], is["Bowl Full"], is["Moon Coop 月亮小馆"], is["Ferry Chinese Restaurant"]], ["noodles", "hotpot", "noodles", "chinese", "chinese"]);
  // More money: the banquet hall is there at once, nothing searched again.
  s.room.handle(ME, { t: "limits", limits: { allergies: {}, custom: [], halal: false, vegetarian: false, budget: 0 } });
  assert.equal(s.room.flush().want?.k, "details", "only its picture");
  assert.equal(s.room.view(ME).cards.length, 8);
  // One kind alone: the two that say so, none of the others Google lists after them.
  const sichuan = await start("West Vancouver", ["hk_cafe"]);
  assert.ok(!sichuan.cards.some((c) => c.wanted && !c.place.far), "there's no HK café in West Vancouver, whatever comes up for it");
});

test("接着找: a city with more than one search brings; again and again, until that's all of them", async () => {
  // Along No. 3 Road, as they are: most of them close together.
  const richmond = many(150, (i) => spot(`Richmond Kitchen ${i} 小厨${i}`, "chinese_restaurant", [49.15 + ((i * 37) % 100) * 0.0004, -123.15 + ((i * 53) % 100) * 0.0004], `${4000 + i} No. 3 Rd, Richmond`, 4.2, 100 + ((i * 7) % 90) * 20, "chinese 中餐"));
  const s = phone(at(22, 19), HERE, richmond);
  const a = areaOf("Richmond")!;
  assert.ok(s.room.ask(ME, KEY, { center: { lat: a.lat, lng: a.lng, label: "Richmond" }, range: "area", at: null, occasion: "casual", likes: ALL_CHINESE, bans: [], limits: {}, lang: "zh" }));
  let v = await s.search();
  assert.equal(v.left, "more");
  assert.ok(v.cards.length >= 40, `${v.cards.length} at first`);
  assert.ok(s.google.asked.some((x) => x.from === 20), "the next page of what was full");
  const first = v.cards[0].place.id;
  s.room.handle(ME, { t: "ballot", approve: [first], veto: null, done: false });
  s.room.flush();
  const seen = [v.cards.length];
  while (v.left === "more" && v.searchesLeft > 0) {
    const before = v.cards.map((c) => c.place.id);
    s.room.handle(ME, { t: "dig" });
    assert.equal(s.room.view(ME).left, "looking");
    s.room.handle(ME, { t: "dig" });
    v = await s.search();
    assert.deepEqual(v.cards.slice(0, before.length).map((c) => c.place.id), before, "what's there stays where it is; the new ones come after");
    assert.deepEqual(v.you.ballot.approve, [first], "and so do the votes");
    seen.push(v.cards.length);
  }
  assert.ok(seen.every((n, i) => !i || n > seen[i - 1] + 15), `each brings more: ${seen}`);
  assert.ok(v.cards.length >= 120, `nearly all of the 150 with the table's four: ${seen}`);
  assert.equal(new Set(v.cards.map((c) => c.place.id)).size, v.cards.length, "each once");
});
