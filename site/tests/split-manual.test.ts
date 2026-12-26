/*
 * 怎么用, 两清's own manual (src/split/manualWords.ts, Manual.tsx). Run with `npx tsx tests/split-manual.test.ts`
 *  1. Both languages for every line, and nothing Chinese in an English one.
 *  2. What it quotes is on a button: 「记一笔」, “Add expense”, letter for letter as words.ts has it, in both languages alike.
 *  3. Its pictures: each one it names was taken in both languages, is there, is as large as it says and marked inside its
 *     edges; and none is kept that no line names (scripts/split_manual_shots.ts).
 *  4. Its addresses: every topic has one of its own.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { T } from "../src/i18n";
import { ASKS, GUIDE, LEAD } from "../src/split/manualWords";
import { SHOTS } from "../src/split/manualShots";
import { W } from "../src/split/words";

let failed = 0;
const ok = (yes: boolean, what: string) => {
  if (!yes) failed++;
  console.log(`${yes ? "ok  " : "FAIL"} ${what}`);
};
const site = join(fileURLToPath(new URL(".", import.meta.url)), "..");
const topics = GUIDE.flatMap((p) => p.topics);
const lines: [string, T][] = [
  ...Object.entries(LEAD).flatMap(([k, v]): [string, T][] => (Array.isArray(v) ? v.map((x, i): [string, T] => [`${k} ${i + 1}`, x]) : [[k, v as T]])),
  ...GUIDE.map((p): [string, T] => [p.id, p.name]),
  ...topics.flatMap((t): [string, T][] => [[`${t.id}, name`, t.name], [`${t.id}, why`, t.why], ...t.how.map((h, i): [string, T] => [`${t.id}, step ${i + 1}`, h]), ...(t.note ? [[`${t.id}, note`, t.note] as [string, T]] : [])]),
  ...ASKS.flatMap((a, i): [string, T][] => [[`question ${i + 1}`, a.q], [`answer ${i + 1}`, a.a]]),
];

// ---------- 1. both languages ----------
{
  const bare = lines.filter(([, x]) => !x.zh.trim() || !x.en.trim()).map(([k]) => k);
  ok(!bare.length, `${lines.length} lines, each in Chinese and in English${bare.length ? ` (not ${bare.join("; ")})` : ""}`);
  const mixed = lines.filter(([, x]) => /[㐀-鿿　-〿＀-￯]/.test(x.en)).map(([k]) => k);
  ok(!mixed.length, `no Chinese, or Chinese punctuation, in an English one${mixed.length ? ` (${mixed.join("; ")})` : ""}`);
  const same = lines.filter(([, x]) => x.zh === x.en).map(([k]) => k);
  ok(!same.length, `none is the same in both${same.length ? ` (${same.join("; ")})` : ""}`);
  ok(topics.every((t) => t.how.length > 0 && t.how.length <= 3), `${topics.length} topics, none with more than three steps`);
}

// ---------- 2. what it quotes ----------
{
  const said = (lang: "zh" | "en") => new Set(Object.values(W).map((w) => (w as T)[lang].replace(/[\n\u2060]/g, "")));
  const quoted = { zh: (s: string) => [...s.matchAll(/「([^」]+)」/g)].map((m) => m[1]), en: (s: string) => [...s.matchAll(/“([^”]+)”/g)].map((m) => m[1]) };
  for (const lang of ["zh", "en"] as const) {
    const words = said(lang);
    const all = lines.flatMap(([k, x]) => quoted[lang](x[lang]).map((q): [string, string] => [k, q]));
    const strange = all.filter(([, q]) => !words.has(q));
    ok(all.length > 40 && !strange.length, `${all.length} quotes in ${lang}, each one what a button or a line says${strange.length ? ` (not ${strange.map(([k, q]) => `${q} in ${k}`).join("; ")})` : ""}`);
  }
  // (the same buttons in both: a step that names one in Chinese names it in English)
  const uneven = lines.filter(([, x]) => quoted.zh(x.zh).length !== quoted.en(x.en).length).map(([k]) => k);
  ok(!uneven.length, `as many in one language as in the other${uneven.length ? ` (not ${uneven.join("; ")})` : ""}`);
  const keyOf = (lang: "zh" | "en", q: string) => Object.entries(W).filter(([, w]) => (w as T)[lang].replace(/[\n\u2060]/g, "") === q).map(([k]) => k);
  const other = lines.flatMap(([k, x]) => {
    const [zh, en] = [quoted.zh(x.zh), quoted.en(x.en)];
    return zh.length === en.length ? zh.flatMap((q) => (en.some((e) => keyOf("en", e).some((w) => keyOf("zh", q).includes(w))) ? [] : [`${q} in ${k}`])) : [];
  });
  ok(!other.length, `and the same ones${other.length ? ` (not ${other.join("; ")})` : ""}`);
}

// ---------- 3. its pictures ----------
{
  const folder = join(site, "public/art/split-manual");
  const named = topics.flatMap((t) => (t.shots ?? []).map((s): [string, string] => [t.id, s]));
  const missing = named.filter(([, s]) => !SHOTS[s]?.zh || !SHOTS[s]?.en).map(([t, s]) => `${s} of ${t}`);
  ok(named.length > 15 && !missing.length, `${named.length} pictures, each taken in both languages${missing.length ? ` (not ${missing.join("; ")})` : ""}`);
  // (what the page says of itself on the picture a chat shows: 都有图)
  const plain = topics.filter((t) => !t.shots?.length).map((t) => t.id);
  ok(!plain.length, `every topic has one${plain.length ? ` (not ${plain.join(", ")})` : ""}`);
  const all = Object.entries(SHOTS).flatMap(([name, s]) => (["zh", "en"] as const).map((lang) => ({ name, lang, shot: s[lang] })));
  // (a webp says how large it is in its first thirty bytes)
  const sizeOf = (file: string): [number, number] | null => {
    const b = readFileSync(file);
    const kind = b.toString("latin1", 12, 16);
    if (kind === "VP8 ") return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
    if (kind === "VP8L") return [(b.readUInt32LE(21) & 0x3fff) + 1, ((b.readUInt32LE(21) >> 14) & 0x3fff) + 1];
    return kind === "VP8X" ? [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1] : null;
  };
  const wrong = all.filter(({ shot }) => {
    const file = join(folder, shot.file);
    const size = existsSync(file) ? sizeOf(file) : null;
    return !size || Math.abs(size[0] - shot.w * 2) > 1 || Math.abs(size[1] - shot.h * 2) > 1;
  });
  ok(!wrong.length, `every file is there, and twice as large as it is shown${wrong.length ? ` (not ${wrong.map((x) => x.shot.file).join(", ")})` : ""}`);
  const out = all.filter(({ shot }) => shot.marks.some(([x, y, w, h]) => x < 0 || y < 0 || x + w > 100.5 || y + h > 100.5 || w <= 0 || h <= 0));
  ok(!out.length, `where to tap is on the picture${out.length ? ` (not on ${out.map((x) => x.shot.file).join(", ")})` : ""}`);
  const spare = Object.keys(SHOTS).filter((s) => !named.some(([, n]) => n === s));
  const files = readdirSync(folder).filter((f) => !all.some(({ shot }) => shot.file === f));
  ok(!spare.length && !files.length, `none is kept for nothing${spare.length || files.length ? ` (${[...spare, ...files].join(", ")})` : ""}`);
  // (a phone fetches one as its topic is opened, so it is each one's weight that is felt)
  const sizes = all.map(({ shot }) => readFileSync(join(folder, shot.file)).length);
  const kb = (n: number) => Math.round(n / 1024);
  ok(Math.max(...sizes) < 64 * 1024 && sizes.reduce((a, b) => a + b, 0) < 2_500_000, `${all.length} files, ${kb(Math.max(...sizes))} KB at most, ${kb(sizes.reduce((a, b) => a + b, 0))} KB together`);
}

// ---------- 4. its addresses ----------
{
  const ids = [...GUIDE.map((p) => p.id), ...topics.map((t) => t.id)];
  ok(new Set(ids).size === ids.length && ids.every((id) => /^[a-z]+$/.test(id)), "every part and every topic has an address of its own");
}

console.log(failed ? `\n${failed} FAILED` : "\nall passed");
process.exit(failed ? 1 : 0);
