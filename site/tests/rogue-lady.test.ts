/**
 * 流氓十三张's 小姐: every line she may say has its words, its place on both tapes and its move; at a table that doesn't
 * drink she doesn't speak of it; and a tape that doesn't come the first time is asked for again, and told of.
 */
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { mock } from "node:test";
import { fileURLToPath } from "node:url";
import { LADY_FILES, LADY_HI, LADY_MORE } from "../src/games/rogueLadyLines";
import { fetchTape, tapeWithin } from "../src/games/rogueTape";
import type { Bus } from "../src/lib/audio/engine";
import { hear, type Wrong } from "../src/lib/oops";

const PUBLIC = join(dirname(fileURLToPath(import.meta.url)), "../public");
let failed = 0;
const ok = (cond: unknown, msg: string) => {
  if (!cond) failed++;
  console.log(cond ? "ok  " : "FAIL", msg);
};

const DRINKING = { zh: /喝|酒|杯|醉|干了/, en: /drink|sip|wine|beer|glass|cheers|bottoms/i };
for (const [part, lines] of Object.entries({ hi: LADY_HI, more: LADY_MORE }) as ["hi" | "more", typeof LADY_MORE][]) {
  const dry = Object.values(lines).filter((l) => !l.drink);
  ok(dry.length >= 4, `${part}: ${dry.length} lines for a table with a penalty of its own`);
  ok(dry.every((l) => !DRINKING.zh.test(l.zh) && !DRINKING.en.test(l.en)), `${part}: none of those speaks of drinking`);
  for (const lang of ["zh", "en"] as const) {
    const tape = LADY_FILES[lang][part];
    ok(Object.keys(lines).every((id) => tape.lines[id]?.[1] > 0.6) && Object.keys(tape.lines).length === Object.keys(lines).length, `${part}: all ${Object.keys(lines).length} are on the ${lang} tape`);
    const spans = Object.values(tape.lines);
    ok(spans.every(([at, long], i) => !spans[i + 1] || at + long <= spans[i + 1][0]), `${part}: one after another on it`);
    ok(existsSync(join(PUBLIC, tape.file)) && statSync(join(PUBLIC, tape.file)).size > 20_000, `${tape.file} is there`);
  }
}
const all = Object.values(LADY_MORE);
ok(all.every((l) => l.move), "whatever she is asked for, she moves to it");
const moves = [...new Set(all.map((l) => l.move!))];
ok(moves.length === 6, `she has six moves (${moves.join(", ")})`);
ok(all.filter((l) => !l.drink).every((l) => l.move !== "toast"), "no glass in her hand where nobody drinks");
/** A lossy WebP with see-through edges says how big it is at bytes 24 to 29. */
const size = (file: string) => {
  const b = readFileSync(file);
  return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1];
};
for (const move of moves) {
  const file = join(PUBLIC, `art/v2/rogue/lady/${move}.webp`);
  const [w, h] = existsSync(file) ? size(file) : [0, 0];
  ok(w === 6 * 440 && h === 4 * 600, `${move}: twenty-four frames, six across (${w} × ${h})`);
}
for (const small of ["heart", "lips", "face"]) ok(existsSync(join(PUBLIC, `art/v2/rogue/lady/${small}.webp`)), `${small}.webp is there`);

/* ---------- a tape on its way to a phone (Steve on his iPhone, 12-26: 「我听不到这些声音」) ---------- */
mock.timers.enable({ apis: ["setTimeout"] });
/** so many seconds go by, and everything that waits for them gets its turn */
const pass = async (s: number) => {
  for (let k = 0; k < s * 10; k++) {
    mock.timers.tick(100);
    await new Promise((r) => setImmediate(r));
  }
};
const told: Wrong[] = [];
hear((w) => told.push(w));
type Way = "comes" | "lost" | "page" | "unreadable" | "slow" | "hangs";
/** A phone, and what becomes of each time it asks for a tape. (`slow`: it takes fifteen seconds to read it) */
const phone = (...ways: Way[]) => {
  let asked = 0;
  let way: Way = "comes";
  globalThis.fetch = (async () => {
    way = ways[Math.min(asked++, ways.length - 1)];
    if (way === "lost") throw new TypeError("Load failed");
    return new Response("abc", { headers: { "content-type": way === "page" ? "text/html" : "audio/mpeg" } });
  }) as typeof fetch;
  const decodeAudioData = () => {
    const which = asked;
    if (way === "unreadable") return Promise.reject(new Error("Decoding failed"));
    if (way === "hangs") return new Promise(() => {});
    return new Promise((ok) => setTimeout(() => ok({ duration: 1, which }), way === "slow" ? 15_000 : 0));
  };
  return { b: { c: { sampleRate: 48000, decodeAudioData } } as unknown as Bus, asked: () => asked };
};
let n = 0;
const tape = () => ({ file: `/t${n++}.mp3`, lines: {} });
/** What came of it within so long. */
const within = async (s: number, p: Promise<unknown>) => {
  let got: unknown = "still waiting";
  void p.then((x) => (got = x));
  await pass(s);
  return got;
};
{
  const [{ b, asked }, t] = [phone("comes"), tape()];
  const twice = [fetchTape(b, t), fetchTape(b, t)];
  ok((await within(0.2, Promise.all(twice))) !== "still waiting" && asked() === 1, "a tape is fetched once, however often it is wanted");
}
for (const way of ["lost", "page", "unreadable", "hangs"] as const) {
  const [{ b, asked }, t] = [phone(way, "comes"), tape()];
  const got = await within(13, fetchTape(b, t));
  ok(got && got !== "still waiting" && asked() === 2, `${way} the first time: asked for again, and there it is`);
}
{
  const [{ b }, t] = [phone("slow"), tape()];
  const p = fetchTape(b, t);
  ok((await within(4.1, tapeWithin(b, t, 4000))) === null, "whoever is about to speak doesn't wait for ever");
  ok(((await within(12, p)) as { which: number }).which === 1, "a phone that takes its time over it keeps the first one, however late");
}
{
  told.length = 0;
  const [{ b, asked }, t] = [phone("hangs", "hangs", "comes"), tape()];
  ok((await within(75, fetchTape(b, t))) === null && told.length === 1, `never read, twice: told of once (${told.map(([, e]) => (e as Error).message)})`);
  ok((await within(1, fetchTape(b, t))) && asked() === 3, "and whoever wants it next asks again");
}
{
  told.length = 0;
  const [{ b, asked }, t] = [phone("unreadable"), tape()];
  ok((await within(2, fetchTape(b, t))) === null && asked() === 2 && told.length === 1, `can't be read, twice: known at once (${told.map(([, e]) => (e as Error).message)})`);
}
mock.timers.reset();

if (failed) {
  console.error(`${failed} failed`);
  process.exit(1);
}
console.log("all passed");
