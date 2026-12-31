/*
 * 命运转盘 · 结束 (src/games/wheel/finale/plan.ts and director.ts): the end of the night, worked out and played
 * through without a screen. Run with `npx tsx tests/wheel-finale.test.ts`
 *  1. The titles: whoever has one really has the most of it, equals share, nobody carries them all.
 *  2. The show: made-up nights of every size. Its moments come in order and it never drags on; everybody ends up as
 *     high, and with the number, the table counted; whoever it is about stands in front, two who come out equal
 *     one after the other; the stage never jumps.
 *  3. The director: every phone is at the same moment, one that comes late too; skipping, less motion, a finger, a
 *     title asked for; the picture stays between the words and the foot of its box, whatever the screen.
 */
import { hitsOf, type Had } from "../src/data/wheelNight";
import { OUTER } from "../src/games/wheel/engine";
import type { Cast } from "../src/games/wheel/finale/cast";
import { Director, sizeOf, STAND, thick } from "../src/games/wheel/finale/director";
import { awardsOf, beatAt, countAt, levelAt, nextBeat, planOf, stopAt, turnAt, type Star } from "../src/games/wheel/finale/plan";
import { mod, near } from "../src/shared/wheelSpin";

let failed = 0;
function ok(cond: unknown, msg: string) {
  if (cond) console.log("ok  ", msg);
  else {
    failed++;
    console.log("FAIL", msg);
  }
}
let seed = 20261225;
const rand = () => {
  seed = (seed * 48271) % 2147483647;
  return seed / 2147483647;
};
const any = (n: number) => Math.floor(rand() * n);

const NAMES = ["阿明", "小美", "Kevin", "大伟", "Milo", "小夏", "老王", "Ken", "Zoe", "Jasmine", "Leo", "阿紫", "小鱼", "Alexander", "Steve"];
const table = (had: Had[]): Star[] => had.map((h, i) => ({ id: `p${i}`, name: NAMES[i % 15], color: "#5b9bff", had: h }));
const sips = (...n: number[]) => table(n.map((drink) => ({ drink })));
const titles = (stars: Star[], dry = false) => awardsOf(stars, dry);
const who = (stars: Star[], key: string, dry = false) => titles(stars, dry).find((a) => a.key === key)?.who.join() ?? null;

/* ---------- 1. the titles ---------- */
{
  ok(titles(sips(0, 0, 0)).length === 0, "nobody was picked: no titles");
  ok(who(sips(2, 5, 1, 3), "chosen") === "1" && who(sips(2, 5, 1, 3), "lucky") === "2", "天选之人 is whoever was picked most, 锦鲤 whoever was picked least");
  ok(who(sips(4, 1, 4, 2), "chosen") === "0,2" && who(sips(4, 4, 4, 1), "chosen") === "0,1,2", "two or three equals share it");
  ok(who(sips(3, 3, 3, 3, 1), "chosen") === null && who(sips(3, 3, 3, 3, 1), "lucky") === "4", "four of them are nobody in particular, and 锦鲤 is still 锦鲤");
  ok(who(sips(3, 0, 0, 0), "lucky") === null && who(sips(3, 1), "lucky") === null && who(sips(2, 2, 2), "lucky") === null, "nor is 锦鲤 anybody when it is three of them, one of two, or everyone");
  ok(titles(sips(3, 0, 1)).find((a) => a.key === "lucky")!.why.zh === "一次都没被抽中" && titles(sips(3, 1, 2)).find((a) => a.key === "lucky")!.why.en === "picked only once", "never picked is said so");

  const full = table([{ drink: 6, far: 7.4 }, { truth: 3, dare: 1 }, { dare: 4 }, { did: 2, put: 3 }, { safe: 2, drink: 1 }, { all: 2, drink: 3 }]);
  const list = titles(full);
  ok(list[0].key === "chosen" && list[1].key === "lucky" && list.length <= 6, "the two that matter come first, and there are no more cards than there is room for");
  ok(list.every((a) => a.title.zh && a.title.en && a.why.zh && a.why.en), "every title and what it is for is there in Chinese and English");
  ok(who(table([{ drink: 5 }, { dare: 1 }, { dare: 1 }, { truth: 2 }]), "drink") === null, "海量 isn't said of whoever is 天选之人 already");
  const dry = table([{ drink: 2, all: 2 }, { dare: 5 }, { drink: 4 }, {}]);
  ok(who(dry, "drink") === "2" && who(dry, "drink", true) === null, "with a penalty of the table's own nobody is 海量");
  ok(titles(dry, true).find((a) => a.key === "all")!.why.zh === "害全桌受罚 2 次" && titles(dry).find((a) => a.key === "all")!.why.zh === "害全桌喝了 2 次", "and nobody made anybody drink");

  let wrong = "";
  for (let k = 0; k < 3000 && !wrong; k++) {
    const stars = table(Array.from({ length: 1 + any(15) }, () => ({ drink: any(6), truth: any(4), dare: any(4), did: any(3), safe: any(4), all: any(3), put: any(5), far: any(90) / 10 })));
    const got = titles(stars, k % 3 === 0);
    const carried = stars.map((_, i) => got.filter((a) => a.who.includes(i)).length);
    if (got.length > 6 || Math.max(...carried) > 2 || new Set(got.map((a) => a.key)).size !== got.length) wrong = `cards: ${got.map((a) => a.key)}`;
    for (const a of got) {
      const of = (s: Star) => (a.key === "chosen" ? hitsOf(s.had) : a.key === "lucky" ? -hitsOf(s.had) : a.key === "far" ? Math.floor(s.had.far ?? 0) : (s.had[a.key] ?? 0));
      const best = Math.max(...stars.map(of));
      if (!a.who.length || a.who.some((i) => of(stars[i]) !== best) || stars.some((s, i) => of(s) === best && !a.who.includes(i))) wrong = `${a.key} went to the wrong one`;
    }
  }
  ok(!wrong, `3000 made-up nights: whoever has a title has the most of it, two at most each, six at most in all ${wrong}`);
}

/* ---------- 2. the show ---------- */
{
  const nights: Star[][] = [sips(1, 0), sips(1), sips(0, 0, 0, 0), sips(2, 2, 2), sips(5, 5, 1, 0, 0), sips(40, 12, 3, 0, 40), sips(130, 9, 1, 0), sips(3, 3, 3, 3, 3, 3)];
  for (let k = 0; k < 400; k++) {
    const most = [2, 6, 12, 30, 90][k % 5];
    nights.push(sips(...Array.from({ length: 1 + any(15) }, () => any(most + 1))));
  }
  const bad: Record<string, string> = {};
  const must = (cond: boolean, what: string, at: string) => {
    if (!cond) bad[what] ??= at;
  };
  let longest = 0;
  for (const stars of nights) {
    const hits = stars.map((s) => hitsOf(s.had));
    const p = planOf(stars, awardsOf(stars, false));
    const here = hits.join();
    longest = Math.max(longest, p.end);
    const order = [p.tip, p.boom, ...p.pop, ...p.rise, p.top, ...p.stops.flatMap((s) => [s.at - s.long, s.at]), p.end];
    must(order.every((x, i) => !i || x >= order[i - 1] - 1e-9), "its moments come in order", here);
    must(p.stack.every((n, i) => n <= 24 && (hits[i] > 0) === n > 0 && hits.every((h, j) => (h > hits[i] ? p.stack[j] >= n : h < hits[i] || p.stack[j] === n))), "counters: at most 24, one at least for whoever was picked, never fewer for more", here);
    must(p.most > 24 || Math.max(...hits) > 24 || p.stack.join() === here, "and on an ordinary night one for every time", here);
    must(hits.every((h, i) => countAt(p, i, p.top) === h && Math.abs(levelAt(p, i, p.top + 0.3) - p.stack[i]) < 0.02), "everybody ends up as high, and with the number, the table counted", here);
    must(hits.every((_, i) => levelAt(p, i, p.rise[0] ?? 0) === 0 && countAt(p, i, 0) === (hits[i] ? 0 : 0)), "and starts from the floor", here);
    let was = hits.map(() => 0);
    for (let t = 0; t < p.top + 0.4; t += 0.05) {
      const now = hits.map((_, i) => countAt(p, i, t));
      must(now.every((n, i) => n >= was[i] && n <= hits[i]), "the numbers only go up", here);
      was = now;
    }
    // the words: each beat once, in order, and nothing missed by going from one moment to the next
    const said = [beatAt(p, 0)];
    for (let t: number | null = 0; (t = nextBeat(p, t)) !== null; ) said.push(beatAt(p, t + 1e-6));
    const want = ["spin", "race", ...(p.chosen.length ? ["turn", "chosen"] : []), ...(p.lucky.length ? ["next", "lucky"] : []), "sum"];
    must(said.join() === want.join(), "what is said comes in order", `${here}: ${said}`);
    // whoever it is about stands in front for as long as it is their moment
    must(p.stops.map((s) => s.i).join() === [...p.chosen, ...p.lucky].join(), "everybody named has a moment", here);
    p.stops.forEach((s, k) => {
      const till = k + 1 < p.stops.length ? p.stops[k + 1].at - p.stops[k + 1].long : p.end;
      for (const t of [s.at + 1e-6, (s.at + till) / 2, till - 1e-6]) must(Math.abs(near(turnAt(p, 77, t).turned + p.mid[s.i] - 180)) < 0.01 && stopAt(p, t) === s, "and stands in front for all of it", here);
      must(till - s.at >= 1.3, "long enough to be seen", here);
    });
    // the stage never jumps
    let last = turnAt(p, 77, 0).turned;
    for (let t = 1 / 60; t < p.end; t += 1 / 60) {
      const now = turnAt(p, 77, t).turned;
      must(Math.abs(now - last) < 27, "the stage never jumps", `${here} at ${t.toFixed(2)}: ${(now - last).toFixed(1)}`);
      last = now;
    }
  }
  for (const what of ["its moments come in order", "counters: at most 24, one at least for whoever was picked, never fewer for more", "and on an ordinary night one for every time", "everybody ends up as high, and with the number, the table counted", "and starts from the floor", "the numbers only go up", "what is said comes in order", "everybody named has a moment", "and stands in front for all of it", "long enough to be seen", "the stage never jumps"]) ok(!bad[what], `${nights.length} nights: ${what} ${bad[what] ?? ""}`);
  ok(longest < 27, `the longest of them is over in ${longest.toFixed(1)} s`);
  const ten = planOf(sips(3, 1, 5, 2, 0, 4, 1, 2, 7, 3), awardsOf(sips(3, 1, 5, 2, 0, 4, 1, 2, 7, 3), false));
  ok(ten.end > 12 && ten.end < 17, `ten people after an evening: ${ten.end.toFixed(1)} s`);
}

/* ---------- 3. the director ---------- */
{
  const stars = sips(3, 1, 5, 2, 0, 5, 1, 2, 4, 3);
  const plan = planOf(stars, awardsOf(stars, false));
  const cast = { guests: [], figures: null, face: null } as unknown as Cast;
  /** a phone that has been watching since `since`, at 60 frames a second */
  const watch = (since: number, set?: (d: Director) => void) => {
    let t = since;
    let ms = 1000;
    const d = new Director(cast, plan, () => t, 77);
    set?.(d);
    return {
      d,
      to(end: number, each?: (d: Director) => void) {
        while (t < end) {
          t += 1 / 60;
          ms += 1000 / 60;
          d.frame(ms);
          each?.(d);
        }
      },
    };
  };
  const numbers = (x: unknown): number[] => (typeof x === "number" ? [x] : x && typeof x === "object" ? Object.values(x).flatMap(numbers) : []);

  let odd = "";
  const spots: string[] = [];
  const one = watch(0);
  one.to(plan.end + 6, ({ moment: m }) => {
    if (!odd && !numbers(m).every(Number.isFinite)) odd = `at ${m.t.toFixed(2)}`;
    if (m.beat !== "sum" && m.spot && m.spot.k > 0.9 && spots.at(-1) !== String(m.spot.i)) spots.push(String(m.spot.i));
  });
  ok(!odd, `every frame of it is a picture ${odd}`);
  ok(spots.join() === "2,5,4", `the lamp goes to the two on top one after the other, then to 锦鲤: ${spots}`);
  ok(one.d.moment.crown.map((k) => +(k === 1)).join() === "0,0,1,0,0,1,0,0,0,0", "both of them have a crown in the end, and nobody else");
  ok(one.d.moment.born.every((k) => Math.abs(k - 1) < 0.01) && one.d.moment.count.join() === "3,1,5,2,0,5,1,2,4,3", "everybody is there with their number");

  const [early, late] = [watch(0), watch(plan.top - 1)];
  early.to(plan.crown! + 1);
  late.to(plan.crown! + 1);
  const [a, b] = [early.d.moment, late.d.moment];
  ok(Math.abs(a.turned - b.turned) < 0.6 && a.beat === b.beat && a.count.join() === b.count.join() && a.spot?.i === b.spot?.i, "a phone that comes in the middle is at the same moment as the others");

  const skipped = watch(0);
  skipped.to(3);
  skipped.d.skip();
  skipped.to(3.4);
  ok(skipped.d.beat === "sum" && skipped.d.moment.count[2] === 5, "跳过 goes straight to the summary, with everybody up");
  const still = watch(0, (d) => (d.still = true));
  still.to(0.1);
  const [x0, y0] = [still.d.moment.turned, still.d.frame(3000)];
  still.to(1.5);
  ok(still.d.beat === "sum" && still.d.moment.turned === x0 && y0.swayX === 0 && still.d.moment.beam < 0.3, "with less motion it starts at the summary, and nothing turns or sways");

  // in the summary: to whoever is asked for, under a finger, and at rest once it is left alone
  const sum = watch(plan.end);
  sum.to(plan.end + 1);
  for (const i of [7, 0, 4]) {
    sum.d.show(i);
    sum.to(sum.d.moment.t + 1.6);
    if (Math.abs(near(sum.d.moment.turned + plan.mid[i] - 180)) > 2 || sum.d.moment.spot?.i !== i) odd = `asked for ${i}`;
  }
  ok(!odd, `whoever is asked for comes to the front, in the light ${odd}`);
  const from = sum.d.moment.turned;
  for (let k = 0; k < 10; k++) sum.d.drag(6);
  sum.to(sum.d.moment.t + 0.05);
  ok(Math.abs(sum.d.moment.turned - from - 60) < 0.5 && !sum.d.calm, "a finger takes the stage with it");
  sum.d.drop(5000);
  sum.to(sum.d.moment.t + 0.3);
  ok(sum.d.moment.turned > from + 90 && sum.d.moment.turned < from + 60 + 420 * 0.35, "and flings it, not faster than one can look");
  sum.to(sum.d.moment.t + 20);
  const slow = sum.d.moment.turned;
  sum.to(sum.d.moment.t + 1);
  ok(Math.abs(sum.d.moment.turned - slow - 13) < 1 && sum.d.calm && !sum.d.resting, "after that it goes round by itself again, slowly");
  sum.to(sum.d.moment.t + 90);
  ok(sum.d.resting, "a phone left on the table lets it come to a stand");

  /* the picture between the words and the foot of its box, on every screen (pixels: half the box, the wheel's radius, the words) */
  const DEG = Math.PI / 180;
  const boxes: [string, number, number, number, number, number][] = [
    ["a tall phone", 390, 185, 187, 150, 0],
    ["a small one", 246, 176, 179, 172, 0],
    ["one held sideways", 169, 166, 406, 70, 0],
    ["the TV", 365, 359, 600, 170, 130],
  ];
  for (const [name, half, r, wide, words, wordsAfter] of boxes) {
    const size = sizeOf(plan.hits.length);
    let out = "";
    const see = watch(0, (d) => (d.place(half, r, wide), (d.words = words)));
    const look = (when: string) => {
      const { eye: e, level } = see.d.moment;
      const u = (r / OUTER) * e.size;
      const middle = e.down * r;
      const [s, c] = [Math.sin(e.high * DEG), Math.cos(e.high * DEG)];
      const roof = -half + see.d.words;
      const stop = stopAt(plan, see.d.moment.t);
      const tops =
        see.d.moment.beat !== "sum" && stop
          ? level[stop.i] * thick(plan.most) + size + 0.24 - e.y
          : 0.9 * ((Math.max(...level) * thick(plan.most) - e.y) * c + STAND * s + size + 0.2);
      if (u * OUTER > wide * 1.01 && see.d.moment.beat !== "sum" && !stop) out ||= `${when}: wider than its box`;
      if (middle - u * tops < roof - 6) out ||= `${when}: ${Math.round(roof - (middle - u * tops))} px over the words' foot`;
      if (see.d.moment.beat === "sum" || !stop) {
        const low = 1.12 * (e.y * c + 1.16 * s);
        if (middle + u * low > half + 6) out ||= `${when}: ${Math.round(middle + u * low - half)} px under its box`;
      } else if (middle + u * size * 0.3 > half) out ||= `${when}: the face is cut off`;
    };
    see.to(plan.top - 0.1);
    look("the race");
    see.to(plan.crown! + 1.2);
    look("天选之人");
    see.to(plan.luck! + 1.2);
    look("锦鲤");
    see.d.words = wordsAfter;
    const [h0, r0] = name === "a tall phone" ? [148, 146] : name === "a small one" ? [100, 98] : [half * 0.9, r * 0.9];
    see.d.place(h0, r0, wide * 0.7);
    see.to(plan.end + 2.5);
    const { eye: e, level } = see.d.moment;
    const u = (r0 / OUTER) * e.size;
    const [s, c] = [Math.sin(e.high * DEG), Math.cos(e.high * DEG)];
    const top = e.down * r0 - u * 0.9 * ((Math.max(...level) * thick(plan.most) - e.y) * c + STAND * s + size + 0.2);
    const low = e.down * r0 + u * 1.12 * (e.y * c + 1.16 * s);
    if (top < -h0 + wordsAfter - 6 || low > h0 + 6) out ||= `the summary: ${Math.round(top)} to ${Math.round(low)} of ±${h0}`;
    ok(!out, `${name}: all of it is in the picture ${out}`);
  }
  ok(mod(sizeOf(15) * 100, 1) >= 0 && sizeOf(15) >= 0.36 && sizeOf(2) <= 0.6, "fifteen are still faces, two are no giants");
}

console.log(failed ? `\n${failed} failed` : "\nall ok");
process.exit(failed ? 1 : 0);
