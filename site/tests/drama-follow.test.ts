/* 戏精大赏 · 朗读「听着我读」: where a reader has got to, from what a phone hears. Run with `npx tsx tests/drama-follow.test.ts` */
import { READINGS } from "../src/data/dramaReadings";
import { soundsOf } from "../src/data/dramaSounds";
import { enNumber, Follower, soundsIn, zhNumber } from "../src/party/drama/follow";

let failed = 0;
const ok = (cond: unknown, what: string) => {
  if (!cond) {
    failed++;
    console.log(`  FAIL ${what}`);
  }
};
const test = (name: string, fn: () => void) => {
  const before = failed;
  fn();
  console.log(`${failed === before ? "ok  " : "FAIL"} ${name}`);
};
/** the same numbers every time */
const dice = (seed: number) => () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);

const HAN = /[㐀-鿿]/;
/** every character with the same sound, for an ear that writes the wrong one */
const alike = new Map<string, string[]>();
const ALL = [...new Set(READINGS.flatMap((r) => r.lines.flatMap((l) => Array.from(l.zh))))].filter((c) => HAN.test(c));
for (const c of ALL) for (const y of soundsOf(c)) alike.set(y, [...(alike.get(y) ?? []), c]);

/** A phone's ear on a reading: it hears each sound a little late, gets some wrong, loses some, and starts over now and then. */
function listen(lines: string[], zh: boolean, seed: number, { wrong = 0.1, lost = 0.04, extra = 0.03, over = 45 } = {}) {
  const r = dice(seed);
  const f = new Follower(lines, zh, soundsOf);
  const sounds = f.heardAs;
  let said: string[] = [];
  let since = 0;
  let fresh = true;
  let worst = 0;
  let off = 0;
  let looks = 0;
  let back = 0;
  sounds.forEach((s, k) => {
    if (r() >= lost) {
      const same = zh ? soundsOf(s.c).flatMap((y) => alike.get(y) ?? []) : [];
      said.push(r() < wrong ? (zh ? (r() < 0.75 && same.length ? same[Math.floor(r() * same.length)] : ALL[Math.floor(r() * ALL.length)]) : r() < 0.6 && s.c.length > 3 ? s.c.slice(0, -1) : "um") : s.c);
    }
    if (r() < extra) said.push(zh ? ALL[Math.floor(r() * ALL.length)] : "uh");
    // (a guess every few sounds)
    if (k % 3 !== 2 && k !== sounds.length - 1) return;
    const was = f.at;
    f.hear(said.join(zh ? "" : " "), fresh);
    fresh = false;
    if (f.at < was) back++;
    const behind = Math.abs(f.at - (s.at + 1));
    worst = Math.max(worst, behind);
    looks++;
    if (behind > (zh ? 8 : 5)) off++;
    if (++since > over / 3) {
      since = 0;
      said = [];
      fresh = true;
    }
  });
  return { f, worst, off: off / Math.max(1, looks), back };
}

test("numbers are heard as they're said", () => {
  ok(zhNumber("20") === "二十" && zhNumber("15") === "十五" && zhNumber("108") === "一百零八" && zhNumber("120") === "一百二十" && zhNumber("7") === "七", "20, 15, 108, 120, 7");
  ok(zhNumber("1999") === "一九九九" && zhNumber("02") === "零二", "a year, and 02");
  ok(enNumber("20").join(" ") === "twenty" && enNumber("1999").join(" ") === "nineteen ninety nine" && enNumber("42").join(" ") === "forty two", "in English");
  ok(soundsIn("Don't, 3 times").join("|") === "dont|three|times", "an English line");
});

test("every reading can be followed by ear, both languages", () => {
  for (const zh of [true, false]) {
    let bad = 0;
    let offs = 0;
    let n = 0;
    for (const [i, piece] of READINGS.entries()) {
      const lines = piece.lines.map((l) => (zh ? l.zh : l.en));
      const { f, off, worst } = listen(lines, zh, 100 + i);
      n++;
      offs += off;
      if (off > 0.06 || f.left > (zh ? 4 : 3)) {
        bad++;
        if (process.argv.includes("--say")) console.log(`   ${piece.id} ${zh ? "zh" : "en"}: off ${(off * 100).toFixed(1)}%, worst ${worst}, left ${f.left}`);
      }
    }
    if (process.argv.includes("--say")) console.log(`   ${zh ? "zh" : "en"}: ${n} pieces, ${bad} badly, off ${((offs / n) * 100).toFixed(2)}% of the time`);
    ok(bad <= 2, `${bad} of ${n} ${zh ? "Chinese" : "English"} readings lose the place`);
  }
});

test("words that aren't in it move nothing", () => {
  const lines = READINGS[0].lines.map((l) => l.zh);
  const f = new Follower(lines, true, soundsOf);
  f.hear("哈哈哈笑死我了快点开始啊大家等着呢手机拿好", true);
  ok(f.at < 4, `a table talking before it starts leaves it at the start (${f.at})`);
  f.hear(lines.slice(0, 3).join(""), true);
  const was = f.at;
  f.hear("哎呀你别笑啊谁的手机响了倒酒倒酒", true);
  ok(f.at === was, "and a joke in the middle leaves it where it was");
});

test("a phrase that comes round again is the next one, not the last", () => {
  const f = new Follower(["我答应你：以后吵架，我先低头。", "我答应你：以后天冷，我先暖被。", "我答应你：以后老了，我先学会不怕。", "我答应你。"], true, soundsOf);
  f.hear("我答应你", true);
  ok(f.line === 0, `the first vow (${f.line})`);
  f.hear("我答应你以后吵架我先低头");
  f.hear("我答应你以后吵架我先低头我答应你");
  ok(f.line === 1, `the second (${f.line})`);
  f.hear("我答应你以后吵架我先低头我答应你以后天冷我先暖被我答应你");
  ok(f.line === 2, `the third (${f.line})`);
});

test("a tap on a word: from there, whatever was said before it", () => {
  for (const zh of [true, false]) {
    const lines = READINGS[3].lines.map((l) => (zh ? l.zh : l.en));
    const f = new Follower(lines, zh, soundsOf);
    const said = lines.slice(0, 4).join(" ");
    f.hear(said, true);
    ok(f.line >= 3, `four lines in (${f.line + 1})`);
    const second = f.pieces.findIndex((p) => p.line === 1);
    f.jump(second);
    f.hear(said);
    ok(f.at === second, "the phone says again what it had heard: it stays where the finger put it");
    f.hear(`${said} ${lines[1]}`);
    ok(f.line >= 1 && f.at > second && f.at <= f.pieces.findIndex((p) => p.line === 2) + 1, `and the line is followed from there (${f.at} from ${second})`);
  }
});

test("a reader who skips a line, repeats one or starts over is found again", () => {
  const L = ["今天的风很轻，像你第一次叫我的名字。", "我站在窗边，等一个不会来的电话。", "楼下的面馆还亮着灯，老板在收摊。", "我忽然很想吃一碗热的，多放葱花。", "想着想着就笑了，原来我也没那么难过。"];
  const f = new Follower(L, true, soundsOf);
  f.hear("今天的风很轻像你第一次叫我的名字", true);
  f.hear("今天的风很轻像你第一次叫我的名字楼下的面馆还亮着灯老板在收摊");
  ok(f.line === 3, `past a line that was left out (${f.line})`);
  const was = f.at;
  f.hear("今天的风很轻像你第一次叫我的名字楼下的面馆还亮着灯老板在收摊老板在收摊");
  ok(f.at === was, "a few words said twice don't send it back");
  f.hear("今天的风很轻像你第一次叫我的名字我站在窗边等一个不会来的电话", true);
  ok(f.line === 2, `from the top again (${f.line})`);
});

test("directions and marks light up with the words round them", () => {
  const f = new Follower(["（深吸一口气）你好。（停三秒）", "再见！"], true, soundsOf);
  ok(f.at === 0, "nothing is lit yet");
  f.hear("你好", true);
  ok(f.pieces.slice(0, f.at).map((p) => p.s).join("") === "（深吸一口气）你好。（停三秒）", "all of the first line");
  f.hear("你好再见");
  ok(f.done && f.at === f.pieces.length, "and to the end");
});

if (failed) {
  console.log(`\n${failed} failed`);
  process.exit(1);
}
console.log("\nall good");
