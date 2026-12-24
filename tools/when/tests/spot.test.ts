// 去哪儿 (2026-12-23): where it is, in the host's own words, with a map's link where they pasted one; or
// the table in 随便 where it's being chosen. What's taken from a paste, what a ticket may open, who may
// say it, and where it's said.
import assert from "node:assert/strict";
import test from "node:test";
import { cleanSpot, eatLink, eatWhen, googleCalendarUrl, inviteText, linkCard, mapLink, onMap, onMapById, readSpot, resultText, SPOT_MAX, tableLink, toIcs } from "../src/engine";
import { EventRoom, memoryStore } from "../src/room/event";

const NOW = Date.UTC(2026, 10, 13, 2, 0);
const SAT = "2026-11-21";
const url = "https://changle.ca/when/abcdefgh";

test("a ticket opens Google's and Apple's maps, and nothing else", () => {
  for (const link of [
    "https://maps.app.goo.gl/AbC123?g_st=ic",
    "https://goo.gl/maps/AbC123",
    "https://www.google.com/maps/place/Main+Street/@49.27,-123.1,17z/data=!3m1!4b1",
    "https://google.ca/maps?q=main+street",
    "https://maps.google.com/?q=main+street",
    "https://maps.google.com/maps?q=main+street",
    "https://maps.apple.com/place?name=Science%20World&place-id=I123",
    "https://maps.apple/p/AbC123",
  ])
    assert.equal(mapLink(link), link);
  assert.equal(mapLink("http://maps.google.com/?q=x"), "https://maps.google.com/?q=x", "never unsealed");
  for (const link of [
    "https://example.com/maps/place/x",
    "https://www.google.com/url?q=https://example.com",
    "https://www.google.com/mapsevil",
    "https://maps.google.com/url?q=https://example.com",
    "https://maps.google.com/local_url?q=https://example.com",
    "https://goo.gl/AbC123",
    "https://maps.app.goo.gl.example.com/AbC123",
    "https://maps.app.goo.gl@example.com/AbC123",
    "https://user:pass@maps.app.goo.gl/AbC123",
    "https://maps.app.goo.gl:8443/AbC123",
    "javascript:alert(1)//maps.app.goo.gl/",
    "data:text/html,maps.apple.com",
    "maps.app.goo.gl/AbC123",
    `https://maps.app.goo.gl/${"x".repeat(1000)}`,
    "",
    null,
    7,
  ])
    assert.equal(mapLink(link), null, String(link));
});

test("what was typed or pasted: its words, and the map's link out of them", () => {
  const said = (text: string) => readSpot(text);
  assert.deepEqual(said("小美家"), { name: "小美家", link: null, other: false });
  assert.deepEqual(said("  Main Street   Station "), { name: "Main Street Station", link: null, other: false });
  // as a phone's map shares it: the name, the address, the link
  assert.deepEqual(said("Science World\n1455 Quebec St\nhttps://maps.app.goo.gl/AbC123?g_st=ic"), { name: "Science World, 1455 Quebec St", link: "https://maps.app.goo.gl/AbC123?g_st=ic", other: false });
  assert.equal(said("科学馆\r\n1455 Quebec St\r\n\r\nhttps://maps.app.goo.gl/AbC123").name, "科学馆，1455 Quebec St");
  assert.equal(said("Science World,\n1455 Quebec St").name, "Science World, 1455 Quebec St", "one comma is enough");
  // its telephone number is no part of where it is, unless that's all there is
  for (const phone of ["(604) 555-0101", "+1 604-555-0101", "604.555.0101"]) assert.equal(said(`Science World\n${phone}\n\nhttps://maps.app.goo.gl/AbC123`).name, "Science World", phone);
  assert.equal(said("604 555 0101").name, "604 555 0101");
  // more than there's room for: the end of the address goes, a part at a time
  assert.equal(said("Stanley Park Pavilion\n610 Pipeline Rd, Vancouver, BC V6G 1Z4, Canada\nhttps://maps.app.goo.gl/AbC123").name, "Stanley Park Pavilion, 610 Pipeline Rd, Vancouver");
  assert.equal(said("https://maps.apple.com/?address=Stanley%20Park%20Pavilion%2C%20610%20Pipeline%20Rd%2C%20Vancouver%2C%20BC%20V6G%201Z4%2C%20Canada").name, "Stanley Park Pavilion, 610 Pipeline Rd, Vancouver");
  assert.deepEqual(said("科学馆：https://maps.app.goo.gl/AbC123，周五见"), { name: "科学馆，周五见", link: "https://maps.app.goo.gl/AbC123", other: false });
  assert.deepEqual(said("科学馆 - https://maps.apple/p/AbC"), { name: "科学馆", link: "https://maps.apple/p/AbC", other: false });
  // the link alone: a long one has the place's name in it, a short one has none
  assert.equal(said("https://www.google.com/maps/place/Science+World/@49.27,-123.1,17z").name, "Science World");
  assert.equal(said("https://www.google.com/maps/place/%E7%A7%91%E5%AD%A6%E9%A6%86/@49.27,-123.1,17z").name, "科学馆");
  assert.equal(said("https://maps.apple.com/place?address=1455%20Quebec%20St&name=Science%20World").name, "Science World");
  assert.equal(said("https://maps.apple.com/?address=1455%20Quebec%20St").name, "1455 Quebec St");
  assert.equal(said("https://maps.google.com/?q=49.2734,-123.1038").name, "", "a point has no name");
  assert.equal(said("https://www.google.com/maps/place/100%/@49.27,-123.1,17z").name, "", "broken letters are no name");
  assert.deepEqual(said("https://maps.app.goo.gl/AbC123"), { name: "", link: "https://maps.app.goo.gl/AbC123", other: false });
  // another site's link isn't kept, and the page says so
  assert.deepEqual(said("【科学馆】 http://dpurl.example/AbC"), { name: "【科学馆】", link: null, other: true });
  assert.deepEqual(said("https://example.com/x"), { name: "", link: null, other: true });
  assert.equal([...said("馆".repeat(200)).name].length, SPOT_MAX);
});

test("a place as a phone sends it", () => {
  assert.deepEqual(cleanSpot({ name: "  小美家\n" }), { name: "小美家" });
  assert.deepEqual(cleanSpot({ name: "x", link: "https://maps.app.goo.gl/AbC" }), { name: "x", link: "https://maps.app.goo.gl/AbC" });
  assert.deepEqual(cleanSpot({ name: "x", link: null, more: 1 }), { name: "x" }, "only what a place has");
  assert.deepEqual(cleanSpot({ table: "0421", born: 1766000000000 }), { table: "0421", born: 1766000000000 });
  for (const bad of [null, "小美家", {}, { name: " " }, { name: 7 }, { name: "x", link: "https://example.com" }, { name: "x", link: 7 }, { table: "421", born: 1 }, { table: 1234, born: 1 }, { table: "1234" }, { table: "1234", born: "1" }, { table: "1234", born: 1.5 }, { table: "1234", born: 0 }]) assert.equal(cleanSpot(bad), null, JSON.stringify(bad));
});

test("on a map: by the link that came along, or by its name; somebody's home isn't on one", () => {
  assert.deepEqual(onMap({ name: "x", link: "https://maps.app.goo.gl/AbC" }), { map: "https://maps.app.goo.gl/AbC", way: "https://maps.app.goo.gl/AbC" });
  assert.deepEqual(onMap({ name: "Main & 12th" }), { map: "https://www.google.com/maps/search/?api=1&query=Main+%26+12th", way: "https://www.google.com/maps/dir/?api=1&destination=Main+%26+12th" });
  const people = ["小美", "Kevin", "May"];
  for (const home of ["小美家", "小美家里", "小美 家", "Kevin家", "我家", "咱们家", "my place", "At my house", "May's place", "Kevin’s home", "小美楼下"]) assert.equal(onMap({ name: home }, people), null, home);
  // a street number can be found, and so can a shop that only sounds like somebody's
  for (const found of ["小美家 1234 Main St", "外婆家", "宜家", "小美发廊", "Joe's", "May's Kitchen", "老王家"]) assert.ok(onMap({ name: found }, people), found);
  assert.deepEqual(onMapById("Science World", "ChIJ_1"), {
    map: "https://www.google.com/maps/search/?api=1&query=Science+World&query_place_id=ChIJ_1",
    way: "https://www.google.com/maps/dir/?api=1&destination=Science+World&destination_place_id=ChIJ_1",
  });
});

function room() {
  const store = memoryStore();
  const it = new EventRoom(store);
  it.create({ code: "abcdefgh", title: "周末火锅", days: [SAT], grain: "periods", hostHash: "host", adminHash: "a", adminSalt: "s", now: NOW, today: "2026-11-12" });
  it.saveMine({ keyHash: "guest", newId: () => "p1", name: "老王", answers: { [`${SAT}:eve`]: 2 }, now: NOW });
  return { store, it };
}

test("only the host says where, before the time is set and after; it's still there after a restart, and can be taken off", () => {
  const { it, store } = room();
  assert.equal(it.state()!.spot, null);
  const spot = { name: "科学馆", link: "https://maps.app.goo.gl/AbC" };
  assert.deepEqual(it.hostAct("guest", { do: "edit", spot }, NOW), { ok: false, error: "forbidden" });
  assert.deepEqual(it.hostAct("host", { do: "edit", spot }, NOW), { ok: true });
  assert.deepEqual(it.state()!.spot, spot);
  const v = it.state()!.v;
  for (const bad of [{ name: "" }, { name: "x", link: "https://example.com" }, "x", 7]) assert.deepEqual(it.hostAct("host", { do: "edit", spot: bad }, NOW), { ok: false, error: "bad" });
  assert.equal(it.state()!.v, v, "nothing changed");
  // another edit leaves it alone, and so does choosing the time, and choosing again
  it.hostAct("host", { do: "edit", minPeople: 1 }, NOW);
  it.hostAct("host", { do: "settle", slot: `${SAT}:eve` }, NOW);
  it.hostAct("host", { do: "reopen" }, NOW);
  assert.deepEqual(new EventRoom(store).state()!.spot, spot);
  // a table in 随便 takes its place
  it.hostAct("host", { do: "edit", spot: { table: "1234", born: 5 } }, NOW);
  assert.deepEqual(it.state()!.spot, { table: "1234", born: 5 });
  it.hostAct("host", { do: "edit", spot: null }, NOW);
  assert.equal(it.state()!.spot, null);
  assert.equal("spot" in store.meta!, false);
});

const result = { title: "周末火锅", url, day: SAT, part: "eve", coming: 2, asked: 2, maybe: [] } as const;

test("the words for the group say where, or that everyone can still have a say", () => {
  for (const tone of ["plain", "easy", "funny"] as const)
    for (const pick of [0, 1, 2]) {
      const lines = (over: object, lang: "zh" | "en") => resultText({ ...result, maybe: [], ...over }, tone, lang, pick).split("\n");
      assert.equal(lines({ where: "科学馆" }, "zh").at(-2), "去哪儿：科学馆");
      assert.equal(lines({ where: "Science World" }, "en").at(-2), "Where: Science World");
      assert.equal(lines({ vote: true }, "zh").at(-2), "去哪吃还在选，点链接来投票。");
      assert.equal(lines({ vote: true }, "en").at(-2), "Still choosing where to eat. Vote at the link.");
      assert.equal(lines({ vote: false }, "zh").length, lines({}, "zh").length);
      assert.deepEqual(lines({ where: "科学馆", starts: [1080, 1110] }, "zh").slice(-3, -1), ["去哪儿：科学馆", "几点开始：18:00、18:30？点你可以的。"]);
      const invite = inviteText({ title: "周末火锅", url, days: [SAT], where: "科学馆" }, tone, "zh", pick).split("\n");
      assert.deepEqual(invite.slice(-2), ["去哪儿：科学馆", url]);
    }
});

test("both calendars have it, whatever is typed", () => {
  const entry = { code: "abcdefgh", title: "周末火锅", day: SAT, part: "eve", setAt: 0 } as const;
  const file = (where?: string) => toIcs({ ...entry, where }).replace(/\r\n /g, "").split("\r\n");
  assert.ok(file("科学馆, 1455 Quebec St; 2\\F").includes("LOCATION:科学馆\\, 1455 Quebec St\\; 2\\\\F"));
  assert.ok(!file().some((line) => line.startsWith("LOCATION")));
  for (const line of toIcs({ ...entry, where: "馆".repeat(60) }).split("\r\n")) assert.ok(Buffer.byteLength(line, "utf8") <= 75);
  assert.equal(new URL(googleCalendarUrl({ ...entry, where: "科学馆 & more" })).searchParams.get("location"), "科学馆 & more");
  assert.equal(new URL(googleCalendarUrl(entry)).searchParams.has("location"), false);
});

test("a link passed on doesn't say where in the chat: it may be somebody's home, and the page is one tap away", () => {
  const { it } = room();
  it.hostAct("host", { do: "edit", spot: { name: "小美家 1234 Main St" } }, NOW);
  assert.doesNotMatch(JSON.stringify(linkCard(it.state()!)), /Main St/);
  it.hostAct("host", { do: "settle", slot: `${SAT}:eve` }, NOW);
  assert.doesNotMatch(JSON.stringify(linkCard(it.state()!)), /Main St/);
});

test("on to 随便: it knows the ticket, and the ticket's people the table", () => {
  assert.equal(eatLink({ code: "abcdefgh", day: SAT, part: "eve" }), "/eat/?from=when&date=2026-11-21&time=18%3A30&occasion=friends&ticket=abcdefgh");
  assert.equal(tableLink("abcdefgh", "1234"), "/eat/r/1234?from=when&ticket=abcdefgh");
  // it plans up to four weeks ahead
  assert.equal(eatWhen(SAT, "2026-11-22"), "past");
  assert.equal(eatWhen(SAT, SAT), "open");
  assert.equal(eatWhen(SAT, "2026-10-25"), "open", "27 days ahead");
  assert.equal(eatWhen(SAT, "2026-10-24"), "later");
});
