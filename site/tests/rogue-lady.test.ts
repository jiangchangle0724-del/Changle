/** 流氓十三张's 小姐: every line she may say has its words, its place on both tapes and its move; and at a table that doesn't drink she doesn't speak of it. */
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { LADY_FILES, LADY_HI, LADY_MORE } from "../src/games/rogueLadyLines";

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

if (failed) {
  console.error(`${failed} failed`);
  process.exit(1);
}
console.log("all passed");
