/*
 * 林波舞: the recorded lines of the coach and the announcer (src/party/limbo/voice.ts). Run with `npx tsx tests/limbo-voice.test.ts`
 * A line that a weak signal lost comes back: it used to be gone for as long as the page was open, and the coach with it.
 */
import type { Bus } from "../src/lib/audio/engine";
import { HYPE_LINES, hypeUrl } from "../src/party/limbo/hype";
import { LINES, RECORDED, clipAt, lineUrl, type Line } from "../src/party/limbo/voice";
import { existsSync } from "node:fs";

let failed = 0;
function ok(cond: unknown, msg: string) {
  if (cond) console.log("ok  ", msg);
  else {
    failed++;
    console.log("FAIL", msg);
  }
}

let answer: () => Promise<Response> = () => Promise.reject(new TypeError("Load failed"));
let asked = 0;
globalThis.fetch = (() => (asked++, answer())) as typeof fetch;
const at = (sampleRate: number) => ({ c: { sampleRate, decodeAudioData: async () => ({ duration: 1 }) } }) as unknown as Bus;
const phone = at(48_000);
const there = async () => new Response(new Uint8Array(8), { headers: { "content-type": "audio/mpeg" } });

const line = "/sounds/limbo/zh/deeper.mp3";
ok((await clipAt(phone, line)) === null && asked === 1, "no signal: nothing to play");
answer = there;
ok(!!(await clipAt(phone, line)) && asked === 2, "the next time it is wanted it is asked for again, and there");
const [a, b] = await Promise.all([clipAt(phone, line), clipAt(phone, line)]);
ok(a === b && asked === 2, "and never again after that");
await clipAt(at(44_100), line);
ok(asked === 3, "but for sound at another rate (headphones on, and an iPhone makes its sound anew)");
answer = async () => new Response("<!doctype html>", { headers: { "content-type": "text/html" } });
await clipAt(phone, "/sounds/limbo/zh/nothing.mp3");
ok((await clipAt(phone, "/sounds/limbo/zh/nothing.mp3")) === null && asked === 4, "a line nobody recorded is asked for once");

for (const lang of RECORDED) {
  const files = [...(Object.keys(LINES) as Line[]).map((l) => lineUrl(lang, l)), ...HYPE_LINES.map((l) => hypeUrl(l.id, lang))];
  const missing = files.filter((f) => !existsSync(`public${f}`));
  ok(files.length > 20 && !missing.length, `${lang}: all ${files.length} lines are recorded${missing.length ? ` (missing: ${missing.join(", ")})` : ""}`);
}

if (failed) {
  console.log(`\n${failed} failed`);
  process.exit(1);
}
console.log("\nall good");
