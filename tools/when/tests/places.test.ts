// Picking the places of a call (大家都在哪？, src/engine/places.ts): the cities under their headings,
// finding one, which one this phone is in, and the hours they share.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import { addDays, awakeHours, awakeThere, CITIES, CITY_BY_ID, cityAreas, cleanPlaces, findCities, homeCity, hoursSaid, PLACES_MAX, usualPlaces } from "../src/engine";
import type { Day, Lang } from "../src/engine";

const WINTER = [0, 1].map((n) => addDays("2026-12-26", n));
const SUMMER = [0, 1].map((n) => addDays("2027-07-03", n));

const clocks = new URL("../../../site/src/tools/clock/list.ts", import.meta.url);
const beside = existsSync(clocks);
test("the cities stand under the world clock's headings", { skip: !beside && "the site isn't beside this tool" }, async () => {
  const { toAdd } = (await import(clocks.href)) as { toAdd: (ids: string[], lang: Lang) => { id: string; group: string }[] };
  for (const lang of ["zh", "en"] as const)
    assert.deepEqual(
      cityAreas(lang).flatMap(({ name, cities }) => cities.map((city) => `${name}: ${city.id}`)),
      toAdd([], lang).map(({ id, group }) => `${group}: ${id}`),
    );
});
test("every city is under one heading, and no heading is empty", () => {
  const all = cityAreas("zh").flatMap(({ cities }) => cities.map((city) => city.id));
  assert.deepEqual([...all].sort(), CITIES.map((city) => city.id).sort());
  for (const { name, cities } of cityAreas("en")) assert.ok(name && cities.length > 0, name);
});

test("a city is found by its own name, its country's or its province's, however it's typed", () => {
  const found = (words: string) => findCities(words).map((city) => city.id);
  assert.deepEqual(found("日本"), ["tokyo"]);
  assert.deepEqual(found("四川"), ["chengdu"]);
  assert.deepEqual(found("Hawaii"), ["honolulu"]);
  // what it's called in Hong Kong or in Taiwan, and for short
  assert.deepEqual(found("三藩市"), ["sanfrancisco"]);
  assert.equal(found("la")[0], "lanzhou");
  assert.ok(found("LA").includes("losangeles"));
  assert.deepEqual(found("sao paulo"), ["saopaulo"]);
  for (const typed of ["xian", "XI AN", "Xi'an", "xi’an"]) assert.deepEqual(found(typed), ["xian"], typed);
  // and as a keyboard from there writes it
  for (const [typed, id] of [["溫哥華", "vancouver"], ["東京", "tokyo"], ["紐約", "newyork"], ["廣東", "guangzhou"], ["臺灣", "taipei"], ["蒙特婁", "montreal"], ["舊金山", "sanfrancisco"], ["澳門", "macau"], ["首爾", "seoul"], ["廈門", "xiamen"], ["伊斯坦堡", "istanbul"]]) assert.equal(found(typed)[0], id, typed);
  // from the start of any word of it, and not from the middle of one (the "tai" in Britain)
  assert.deepEqual(found("york"), ["newyork"]);
  assert.ok(!found("tai").includes("london"));
  // its own name comes before its country's: 中国 first, though every city in China goes by it too
  assert.equal(found("中国")[0], "china");
  assert.equal(found("china")[0], "china");
  assert.deepEqual(found(""), []);
  assert.deepEqual(found("  "), []);
  assert.deepEqual(found("火星"), []);
  // and every one of them by both its names, first
  for (const city of CITIES) for (const name of [city.zh, city.en]) assert.equal(findCities(name)[0].id, city.id, name);
});

const finder = new URL("../../../site/src/tools/clock/find.ts", import.meta.url);
test("the world clock finds the same cities by the same names", { skip: !existsSync(finder) && "the site isn't beside this tool" }, async () => {
  const theirs = (await import(finder.href)) as { findCities: (words: string) => { id: string }[]; NAMES: string[] };
  assert.ok(theirs.NAMES.length > 150);
  for (const words of [...theirs.NAMES, "c", "ch", "新", "广", "加", "溫哥華", "馬來西亞", "灣區", "tai", "united", "火星"])
    assert.deepEqual(findCities(words).map((city) => city.id), theirs.findCities(words).map((city) => city.id), words);
});

test("the city this phone is in", () => {
  const at = (tz: string, picked: string[] = []) => homeCity(WINTER, picked, tz);
  assert.equal(at("America/Vancouver"), "vancouver");
  assert.equal(at("Asia/Shanghai"), "china");
  // the one that was picked, where several share a clock
  assert.equal(at("America/Los_Angeles"), "losangeles");
  assert.equal(at("America/Los_Angeles", ["seattle", "china"]), "seattle");
  assert.equal(at("America/Los_Angeles", ["china", "tokyo"]), "losangeles");
  // a zone without a city goes by one whose clock reads the same; where there's none, it has none
  assert.equal(at("America/Detroit"), "toronto");
  assert.equal(at("America/Whitehorse"), "vancouver");
  assert.equal(at("Asia/Kathmandu"), null);
});

test("what's on offer first: what was picked, what the world clock on this phone has, then the usual ones", () => {
  const first = usualPlaces("vancouver", []);
  assert.equal(first[0], "china");
  assert.equal(first.length, 12);
  assert.ok(!first.includes("vancouver") && !usualPlaces("toronto", []).includes("toronto"));
  assert.deepEqual(usualPlaces("vancouver", ["seoul"], ["vancouver", "cairo", "seoul", "nowhere", "__proto__"]).slice(0, 4), ["seoul", "cairo", "china", "hongkong"]);
  // as many as a call can have, and they're all there
  const many = CITIES.filter((city) => city.id !== "vancouver").map((city) => city.id).slice(0, PLACES_MAX - 1);
  assert.deepEqual(usualPlaces("vancouver", many).slice(0, many.length), many);
  for (const id of usualPlaces(null, [], [])) assert.ok(CITY_BY_ID[id]);
});

test("the hours they share, by the clock here", () => {
  const said = (places: string[], tz = "America/Vancouver", days: readonly Day[] = WINTER) => {
    const { spans, all } = awakeThere(places, days, tz);
    return `${all ? "" : "not all: "}${spans.map((span) => hoursSaid(span, "zh")).join("、")}`;
  };
  assert.equal(said(["vancouver"]), "7–23 点");
  assert.equal(said(["vancouver", "china"]), "7–8 点、16–23 点");
  assert.equal(said(["vancouver", "china"], "Asia/Shanghai"), "7–14 点、22–23 点");
  assert.equal(said(["vancouver", "toronto"], "America/Vancouver", SUMMER), "7–20 点");
  // two that are never up together with a third: it's when the most of them are
  assert.equal(said(["vancouver", "paris", "tokyo"]), "not all: 0–24 点");
  // a stretch that goes on past midnight is one stretch
  assert.equal(said(["paris", "sydney"], "America/Vancouver"), "13–15 点、23–5 点");
});

test("they are the hours the gathering asks about, for any two places", () => {
  const each = [...new Map(CITIES.map((city) => [city.tz, city.id])).values()];
  for (const days of [WINTER, SUMMER])
    for (const [i, a] of each.entries())
      for (const b of each.slice(i + 1)) {
        const places = cleanPlaces([a, b]);
        const asked = Object.values(awakeHours(places, days)).reduce((sum, [from, to]) => sum + (to === 1439 ? 1440 : to) - from, 0);
        for (const tz of ["America/Vancouver", CITY_BY_ID[a].tz, "Asia/Kolkata"]) {
          const { spans, all } = awakeThere(places, days, tz);
          assert.equal(spans.reduce((sum, { from, to }) => sum + to - from, 0), asked, `${a} and ${b} from ${tz}`);
          assert.ok(all, `${a} and ${b} are never up together`);
          for (const [k, { from, to }] of spans.entries()) {
            assert.ok(from >= 0 && from < 1440 && to > from && to - from <= 1440);
            // in order, and with a gap between them
            if (k > 0) assert.ok(from > spans[k - 1].to, `${a} and ${b} from ${tz}`);
          }
        }
      }
});
