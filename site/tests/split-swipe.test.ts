/**
 * An expense's row slid aside (src/split/swipe.ts), and a new expense like one already there
 * (draftLike, src/split/draft.ts). Run with `npx tsx tests/split-swipe.test.ts`.
 */
import { draftLike, draftOf, saying } from "../src/split/draft";
import { localDay } from "../src/split/format";
import { restAt, shownAt } from "../src/split/swipe";
import { randomLedger } from "./split/ledgers";

let failed = 0;
function ok(cond: unknown, msg: string) {
  if (cond) console.log("ok  ", msg);
  else {
    failed++;
    console.log("FAIL", msg);
  }
}

// ---------- where it's shown ----------
const W = 150;
{
  let same = true;
  for (let x = -W; x <= 0; x += 0.5) if (shownAt(x, W) !== x) same = false;
  ok(same, "between open and closed: where the finger has it");
}
ok(shownAt(-W - 60, W) > -W - 60 && shownAt(-W - 60, W) < -W, `past open: closer to open than the finger (${shownAt(-W - 60, W).toFixed(1)})`);
ok(shownAt(40, W) > 0 && shownAt(40, W) < 40, `past closed: closer to closed than the finger (${shownAt(40, W).toFixed(1)})`);
{
  let jumps = 0;
  for (let x = -W - 50; x <= 50; x += 0.01) if (Math.abs(shownAt(x + 0.01, W) - shownAt(x, W)) > 0.011) jumps++;
  ok(!jumps, "it never jumps, past either end or across them");
}
ok(shownAt(-80, 0) === 0 && shownAt(30, 0) === 0, "nothing behind it: it doesn't move");

// ---------- where it rests ----------
ok(restAt(-10, -1, W) === -W && restAt(-140, -1, W) === -W, "thrown toward the start: open, from anywhere");
ok(restAt(-140, 1, W) === 0 && restAt(-10, 1, W) === 0, "thrown back: closed, from anywhere");
ok(restAt(-W, 0, W) === -W && restAt(-80, 0, W) === -W && restAt(-70, 0, W) === 0 && restAt(0, 0, W) === 0, "put down: whichever end is nearer");
ok(restAt(-40, -0.2, W) === -W && restAt(-110, 0.2, W) === 0, "carried slowly: where it's heading decides");
ok(restAt(30, -0.1, W) === 0, "pulled past closed and let go: closed");
ok(restAt(-80, -3, 0) === 0, "nothing behind it: closed");

// ---------- a new expense like one already there ----------
{
  const now = new Date(2026, 11, 12, 13, 30).getTime();
  let checked = 0;
  let wrong = "";
  for (let seed = 1; seed <= 200 && !wrong; seed++) {
    const l = randomLedger(seed);
    for (const e of l.entries) {
      if (e.kind !== "expense" || e.gone !== undefined) continue;
      const was = JSON.stringify(draftOf(e, l));
      const like = saying(draftLike(e, l, now), l);
      const same = saying(draftOf(e, l), l);
      if (JSON.stringify(draftOf(e, l)) !== was) wrong = `seed ${seed}: draftLike changed what draftOf gives`;
      else if (!like || !same) {
        if (!!like !== !!same) wrong = `seed ${seed}: ${e.id} says ${JSON.stringify(same)} as itself and ${JSON.stringify(like)} as a new one`;
      } else {
        const { date: d1, ...rest1 } = like;
        const { date: _d2, ...rest2 } = same;
        if (d1 !== localDay(now)) wrong = `seed ${seed}: ${e.id}'s new one is for ${d1}, not today`;
        else if (JSON.stringify(rest1) !== JSON.stringify(rest2)) wrong = `seed ${seed}: ${e.id} as a new one says ${JSON.stringify(rest1)}, as itself ${JSON.stringify(rest2)}`;
      }
      checked++;
    }
  }
  ok(!wrong && checked > 500, `${checked} expenses of 200 made-up ledgers: a new one like each says the same but for its day, today${wrong ? ` (${wrong})` : ""}`);
}

if (failed) {
  console.log(`\n${failed} failed`);
  process.exit(1);
}
console.log("\nall passed");
