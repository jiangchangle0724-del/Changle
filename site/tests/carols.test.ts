/*
 * Christmas: the carols' programme (src/lib/carols.ts) and the days the site wears its skin (index.html).
 * Run with `npx tsx tests/carols.test.ts`
 * From December 17 to the 29th, B.C. time, every phone and TV works out the same carol at the same
 * moment, one after another without a gap; the page's own script puts the skin on for the same days.
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync, statSync } from "node:fs";
import { CAROLS, CAROL_POOLS, carolsOn, slotAt, type Slot } from "../src/lib/carols";
import { WEEK, moodAt } from "../src/lib/station";
import { skinOf } from "../src/shared/season";

let failed = 0;
function ok(cond: unknown, msg: string) {
  if (cond) console.log("ok  ", msg);
  else {
    failed++;
    console.log("FAIL", msg);
  }
}
const at = (iso: string) => Date.parse(iso);
const file = (path: string) => new URL(`../public${path}`, import.meta.url);

// the songs: each has its recording, and the recordings made for Christmas are named after what's in them
const ids = new Set(CAROLS.map((c) => c.id));
ok(ids.size === CAROLS.length && CAROLS.length >= 10, `${CAROLS.length} carols, each with its own id`);
ok(
  CAROLS.every((c) => c.name.zh && c.name.en),
  "every carol has a name in Chinese and English",
);
for (const c of CAROLS) ok(existsSync(file(c.file)) && statSync(file(c.file)).size < 1_300_000 && c.ms > 40_000 && c.ms < 80_000, `${c.id}: ${c.file} is there, about a minute long`);
ok(
  CAROLS.filter((c) => c.file.includes("/xmas/")).every((c) => c.file.includes(createHash("sha1").update(readFileSync(file(c.file))).digest("hex").slice(0, 8))),
  "a new recording has a new name (phones keep a file for good)",
);

// the pools
const moods = new Set(WEEK.flat().map(([, m]) => m));
for (const mood of moods) ok(CAROL_POOLS[mood]?.length >= 4 && new Set(CAROL_POOLS[mood]).size === CAROL_POOLS[mood].length && CAROL_POOLS[mood].every((id) => ids.has(id)), `${mood}: ${CAROL_POOLS[mood]?.length} carols, all of them real`);
ok(
  CAROLS.every((c) => Object.values(CAROL_POOLS).some((p) => p.includes(c.id))),
  "every carol is in some mood",
);

// the whole of Christmas, song after song
const from = at("2026-12-17T00:00:00-07:00");
const to = at("2026-12-30T00:00:00-07:00");
const slots: Slot[] = [];
for (let t = from; t < to; t = slots[slots.length - 1].end) slots.push(slotAt(t));
ok(slots.length > 16_000, `${slots.length} songs from the 17th to the 29th`);
ok(
  slots.every((s, i) => !i || Math.abs(s.start - slots[i - 1].end) < 0.01),
  "each starts the moment the one before it ends",
);
const twice = slots.filter((s, i) => i && s.song === slots[i - 1].song && moodAt(s.start) === moodAt(slots[i - 1].start));
ok(!twice.length, "never the same carol twice in a row within a mood");
ok(
  slots.every((s) => s.cut || Math.abs(s.end - s.start - s.song.ms) < 0.01),
  "a carol that isn't faded out is played to its end",
);
ok(
  slots.every((s) => s.end > s.start && CAROL_POOLS[moodAt(s.start + 1)].includes(s.song.id)),
  "each is one of its hour's",
);
ok(
  [0.001, 0.4, 0.999].every((f) => slots.every((s) => { const a = slotAt(s.start + (s.end - s.start) * f); return a.song === s.song && Math.abs(a.start - s.start) < 0.01; })),
  "whenever a phone opens the site it works out the same carol, from the same moment",
);
const party = new Set(slots.filter((s) => s.start >= at("2026-12-25T19:00:00-07:00") && s.end <= at("2026-12-25T23:00:00-07:00")).map((s) => s.song.id));
ok(party.size >= 6, `Christmas evening has ${party.size} different ones: ${[...party].join(", ")}`);

// the days: the page's script and the season the music follows say the same
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const script = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).filter((s) => s.includes("dataset.skin = "));
ok(script.length === 1, "one script in index.html puts the skin on");
function skinAt(ms: number, search = "", hostname = "changle.ca") {
  const bar = { content: "#0e0c22" };
  const written: string[] = [];
  const document = { documentElement: { dataset: {} as Record<string, string> }, querySelector: () => bar, write: (s: string) => written.push(s) };
  class Clock extends Date {
    static now = () => ms;
  }
  new Function("document", "location", "Date", script[0])(document, { search, hostname, pathname: "/" }, Clock);
  const on = document.documentElement.dataset.skin === "xmas";
  ok(on === (written.length === 1) && on === (bar.content !== "#0e0c22"), `  ${new Date(ms).toISOString()} ${search}: ${on ? "the skin, its stylesheet and its bar" : "nothing changed"}`);
  return on;
}
for (const iso of ["2026-12-16T23:59:59-07:00", "2026-12-17T00:00:00-07:00", "2026-12-24T20:00:00-07:00", "2026-12-27T00:00:00-07:00", "2026-12-29T23:59:59-07:00", "2026-12-30T00:00:00-07:00", "2027-01-01T00:00:00-07:00", "2027-07-01T12:00:00-07:00", "2027-12-20T09:00:00-07:00"])
  ok(skinAt(at(iso)) === (skinOf(at(iso)) === "xmas") && carolsOn(at(iso)) === (skinOf(at(iso)) === "xmas"), `${iso}: ${carolsOn(at(iso)) ? "Christmas" : "an ordinary day"}, for the skin and for the music`);
ok(skinAt(at("2026-07-01T12:00:00-07:00"), "?skin=xmas") && !skinAt(at("2026-12-24T12:00:00-07:00"), "?skin=none"), "?skin=xmas puts it on any day, ?skin=none leaves it off");
ok(!skinAt(at("2026-12-24T12:00:00-07:00"), "?now=2026-12-31T12:00", "127.0.0.1") && skinAt(at("2026-12-24T12:00:00-07:00"), "?now=2026-12-31T12:00"), "only a test on this computer moves the date with ?now=");

if (failed) {
  console.log(`\n${failed} failed`);
  process.exit(1);
}
console.log("\nall good");
