/*
 * A feast: the programme of the songs made for it (src/lib/feasts.ts) and the days the site wears its skin (index.html).
 * Run with `npx tsx tests/feasts.test.ts`
 * Christmas from December 17 to the 29th, the New Year from the 30th to January 20, the Lunar New Year from the 21st to
 * the lanterns, B.C. time: every phone and TV works out the same song at the same moment, one after another without a
 * gap; the page's own script puts the skin on for the same days.
 */
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { FEASTS, slotAt, type Slot } from "../src/lib/feasts";
import { WEEK, moodAt } from "../src/lib/station";
import { skinOf, type Skin } from "../src/shared/season";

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
const moods = new Set(WEEK.flat().map(([, m]) => m));

for (const [feast, { songs, pools }] of Object.entries(FEASTS)) {
  // the songs: each has its recording, and the recordings made for the feast are named after what's in them
  const ids = new Set(songs.map((c) => c.id));
  ok(ids.size === songs.length && songs.length >= 10, `${feast}: ${songs.length} songs, each with its own id`);
  ok(
    songs.every((c) => c.name.zh && c.name.en),
    `${feast}: every song has a name in Chinese and English`,
  );
  for (const c of songs) ok(existsSync(file(c.file)) && statSync(file(c.file)).size < 1_300_000 && c.ms > 38_000 && c.ms < 80_000, `${c.id}: ${c.file} is there, about a minute long`);
  ok(
    songs.filter((c) => c.file.includes(`/${feast}/`)).every((c) => c.file.includes(createHash("sha1").update(readFileSync(file(c.file))).digest("hex").slice(0, 8))),
    `${feast}: a new recording has a new name (phones keep a file for good)`,
  );
  ok(
    readdirSync(file(`/sounds/${feast}`)).every((f) => songs.some((c) => c.file.endsWith(`/${f}`))),
    `${feast}: no recording lies about that nothing plays`,
  );
  // the pools
  for (const mood of moods) ok(pools[mood]?.length >= 4 && new Set(pools[mood]).size === pools[mood].length && pools[mood].every((id) => ids.has(id)), `${feast}, ${mood}: ${pools[mood]?.length} songs, all of them real`);
  ok(
    songs.every((c) => Object.values(pools).some((p) => p.includes(c.id))),
    `${feast}: every song is in some mood`,
  );
}

// from the first day of Christmas to the evening of the lanterns, song after song
const from = at("2026-12-17T00:00:00-07:00");
const turns = [at("2026-12-30T00:00:00-07:00"), at("2027-01-21T00:00:00-07:00")];
const to = at("2027-02-21T00:00:00-07:00");
const slots: Slot[] = [];
for (let t = from; t < to; t = slots[slots.length - 1].end) slots.push(slotAt(t)!);
ok(slots.length > 88_000, `${slots.length} songs from December 17 to February 20`);
ok(
  slots.every((s, i) => !i || Math.abs(s.start - slots[i - 1].end) < 0.01),
  "each starts the moment the one before it ends",
);
ok(slotAt(from - 1) === undefined && slotAt(to) === undefined, "no programme before the first feast or after the last");
ok(turns.every((t) => slots.some((s) => s.start === t)) && slots[slots.length - 1].end === to, "one feast's programme gives way to the next at midnight, and the last ends at one");
const twice = slots.filter((s, i) => i && s.song === slots[i - 1].song && moodAt(s.start) === moodAt(slots[i - 1].start) && !turns.includes(s.start));
ok(!twice.length, "never the same song twice in a row within a mood");
ok(
  slots.every((s) => s.cut || Math.abs(s.end - s.start - s.song.ms) < 0.01),
  "a song that isn't faded out is played to its end",
);
ok(
  slots.every((s) => s.end > s.start && FEASTS[skinOf(s.start + 1)!].pools[moodAt(s.start + 1)].includes(s.song.id)),
  "each is one of its hour's, and of its feast's",
);
ok(
  [0.001, 0.4, 0.999].every((f) => slots.every((s) => { const a = slotAt(s.start + (s.end - s.start) * f)!; return a.song === s.song && Math.abs(a.start - s.start) < 0.01; })),
  "whenever a phone opens the site it works out the same song, from the same moment",
);
const evening = (day: string, hours: number, least: number) => {
  const a = at(`${day}T19:00:00-07:00`);
  const heard = new Set(slots.filter((s) => s.start >= a && s.end <= a + hours * 3600e3).map((s) => s.song.id));
  ok(heard.size >= least, `the evening of ${day} has ${heard.size} different ones: ${[...heard].join(", ")}`);
};
evening("2026-12-25", 4, 6);
evening("2026-12-31", 6, 8);
evening("2027-02-05", 6, 7);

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
  const on = document.documentElement.dataset.skin as Skin | undefined;
  ok(!!on === (written.length === 1) && !!on === (bar.content !== "#0e0c22") && (!on || (written[0].includes(`/src/styles/${on}.css`) && written[0].includes(`/art/${on}/v1/table.webp`))), `  ${new Date(ms).toISOString()} ${search}: ${on ? `${on}, its stylesheet, its table and its bar` : "nothing changed"}`);
  return on;
}
const days = ["2026-12-16T23:59:59", "2026-12-17T00:00:00", "2026-12-24T20:00:00", "2026-12-27T00:00:00", "2026-12-29T23:59:59", "2026-12-30T00:00:00", "2026-12-31T23:59:59", "2027-01-01T00:00:00", "2027-01-20T23:59:59", "2027-01-21T00:00:00", "2027-02-06T00:00:00", "2027-02-20T23:59:59", "2027-02-21T00:00:00", "2027-07-01T12:00:00", "2027-12-20T09:00:00", "2028-01-05T09:00:00"];
// (the last evening of every Lunar New Year on the list, and the morning after)
for (const day of ["2028-02-09", "2029-02-27", "2030-02-17", "2031-02-06", "2032-02-25"]) days.push(`${day}T23:59:59`, new Date(Date.parse(`${day}T00:00:00Z`) + 864e5).toISOString().slice(0, 19));
for (const iso of days) ok(skinAt(at(`${iso}-07:00`)) === skinOf(at(`${iso}-07:00`)), `${iso}: ${skinOf(at(`${iso}-07:00`)) ?? "an ordinary day"}, for the skin and for the music`);
ok(days.map((d) => skinOf(at(`${d}-07:00`))?.[0] ?? "-").join("") === "-xxxxnnnnccc--xnc-c-c-c-c-", "which are Christmas's, which the New Year's and which the Lunar New Year's");
ok(skinOf(at("2026-01-05T12:00:00-07:00")) === undefined, "a clock nobody has set wears nothing");
const asked = (search: string, day = "2026-07-01", host?: string) => skinAt(at(`${day}T12:00:00-07:00`), search, host);
ok(asked("?skin=xmas") === "xmas" && asked("?skin=newyear") === "newyear" && asked("?skin=cny") === "cny" && !asked("?skin=none", "2026-12-24") && !asked("?skin=constructor", "2026-12-24"), "?skin= puts one on any day, ?skin=none leaves it off");
ok(asked("?now=2027-03-31T12:00", "2026-12-24", "127.0.0.1") === undefined && asked("?now=2027-03-31T12:00", "2026-12-24") === "xmas", "only a test on this computer moves the date with ?now=");

if (failed) {
  console.log(`\n${failed} failed`);
  process.exit(1);
}
console.log("\nall good");
