import { hitsOf, type Had } from "../../../data/wheelNight";
import type { T } from "../../../i18n";
import { ringOf } from "../../../shared/wheelSpin";

/**
 * 命运转盘 · the end of the night, worked out before anything moves: who gets which title, and the show itself.
 * The wheel goes dark, spins once more by itself, falls on its back and is a round stage; everybody jumps out of
 * a slice of it, and each stands on as many counters as the wheel has picked them, one more at a time, until only
 * one is still going up. Then whoever that was, whoever it hardly ever picked, and the summary.
 *
 * Everything is a time on one clock (seconds since 结束), so every phone and the big screen are at the same
 * moment, one that comes late too. No React and no DOM here: tests/wheel-finale.test.ts runs it as it is.
 */

/** Somebody at the end of the night, in the order they sit: they stand round the stage the same way. */
export type Star = { id: string; name: string; color: string; had: Had };

/* ---------- the titles ---------- */

export type AwardKey = "chosen" | "lucky" | "put" | "did" | "dare" | "truth" | "all" | "safe" | "far" | "drink";
export type Award = { key: AwardKey; title: T; /** which of the stars */ who: number[]; why: T };

const times = (n: number) => `${n} ${n === 1 ? "time" : "times"}`;
type Rule = { key: AwardKey; title: T; of: (h: Had) => number; /** less than this is no title */ least: number; why: (n: number, dry: boolean) => T; wet?: boolean };
const RULES: Rule[] = [
  { key: "put", title: { zh: "最会整人", en: "Evil genius" }, of: (h) => h.put ?? 0, least: 2, why: (n) => ({ zh: `塞的格子中了 ${n} 次`, en: `their slices came up ${times(n)}` }) },
  { key: "did", title: { zh: "节目担当", en: "Star of the show" }, of: (h) => h.did ?? 0, least: 2, why: (n) => ({ zh: `表演了 ${n} 个节目`, en: `did ${n} acts` }) },
  { key: "dare", title: { zh: "胆子最大", en: "Fearless" }, of: (h) => h.dare ?? 0, least: 2, why: (n) => ({ zh: `大冒险 ${n} 次`, en: `${n} dares` }) },
  { key: "truth", title: { zh: "没有秘密", en: "No secrets left" }, of: (h) => h.truth ?? 0, least: 2, why: (n) => ({ zh: `真心话 ${n} 次`, en: `${n} truths` }) },
  { key: "all", title: { zh: "全桌公敌", en: "Everyone's problem" }, of: (h) => h.all ?? 0, least: 1, why: (n, dry) => (dry ? { zh: `害全桌受罚 ${n} 次`, en: `got the whole table ${times(n)}` } : { zh: `害全桌喝了 ${n} 次`, en: `made everyone drink ${times(n)}` }) },
  { key: "safe", title: { zh: "免死金牌", en: "Nine lives" }, of: (h) => h.safe ?? 0, least: 2, why: (n) => ({ zh: `免罪 ${n} 次`, en: `safe ${times(n)}` }) },
  { key: "far", title: { zh: "大力出奇迹", en: "The big arm" }, of: (h) => Math.floor(h.far ?? 0), least: 3, why: (n) => ({ zh: `一把转了 ${n} 圈`, en: `${n} turns in one spin` }) },
  { key: "drink", title: { zh: "海量", en: "Bottomless" }, of: (h) => h.drink ?? 0, least: 3, wet: true, why: (n) => ({ zh: `喝了 ${n} 次`, en: `drank ${times(n)}` }) },
];
/** as many cards as the summary has room for, and as many as one person can carry */
const CARDS = 6;
const EACH = 2;

/** Whoever has the most (or the least) of something, unless that is half the table. */
const those = (list: number[], of: number) => list.flatMap((n, i) => (n === of ? [i] : []));

/** Tonight's titles, the best known first: 天选之人, 锦鲤, then what else there is to say, going round the table rather than to one person. `dry`: nobody here drinks. */
export function awardsOf(stars: readonly Star[], dry: boolean): Award[] {
  const hits = stars.map((s) => hitsOf(s.had));
  const top = Math.max(0, ...hits);
  const low = Math.min(...hits);
  if (!top) return [];
  const out: Award[] = [];
  const most = those(hits, top);
  if (most.length <= 3) out.push({ key: "chosen", title: { zh: "天选之人", en: "The Chosen One" }, who: most, why: { zh: `被抽中 ${top} 次`, en: `picked ${times(top)}` } });
  const least = those(hits, low);
  if (stars.length > 2 && low < top && least.length <= 2) out.push({ key: "lucky", title: { zh: "今晚的锦鲤", en: "Luckiest tonight" }, who: least, why: low ? { zh: `只被抽中 ${low} 次`, en: `picked only ${low === 1 ? "once" : times(low)}` } : { zh: "一次都没被抽中", en: "never picked, not once" } });
  const has = stars.map((_, i) => out.filter((a) => a.who.includes(i)).length);
  const chosen = out.find((a) => a.key === "chosen")?.who ?? [];
  const rest = RULES.filter((r) => !(r.wet && dry)).flatMap((r): Award[] => {
    const list = stars.map((s) => r.of(s.had));
    const n = Math.max(0, ...list);
    const who = those(list, n);
    // (海量 for whoever was picked most says the same thing twice)
    if (r.key === "drink" && who.some((i) => chosen.includes(i))) return [];
    return n >= r.least && who.length <= 2 && who.length < Math.max(2, stars.length) ? [{ key: r.key, title: r.title, who, why: r.why(n, dry) }] : [];
  });
  while (rest.length && out.length < CARDS) {
    // whoever has fewest so far goes first
    const carried = (a: Award) => Math.max(...a.who.map((i) => has[i]));
    const next = rest.reduce((a, b) => (carried(b) < carried(a) ? b : a));
    if (carried(next) >= EACH) break;
    rest.splice(rest.indexOf(next), 1);
    for (const i of next.who) has[i]++;
    out.push(next);
  }
  return out;
}

/* ---------- the show ---------- */

/** Somebody's moment: the stage takes `long` to turn round to them, and they stand in front at `at`. */
export type Stop = { i: number; at: number; long: number; key: "chosen" | "lucky" };

export type Plan = {
  hits: number[];
  max: number;
  /** how many counters each of them stands on, one for every time; on a very long night as many as can still be told apart, in proportion */
  stack: number[];
  most: number;
  /** the slices of the stage: one a person */
  mid: number[];
  /** it starts to fall; it lies flat, with a bang */
  tip: number;
  boom: number;
  /** when each of them jumps out */
  pop: number[];
  /** when the first counter comes up, the second... */
  rise: number[];
  /** how long one takes to come up */
  step: number;
  /** nobody is going up any more */
  top: number;
  /** whose moment comes when: whom it picked most, then whom it hardly picked. Two who come out equal have one each, right after each other */
  stops: Stop[];
  /** whom it picked most (nobody, when that is most of the table), and when the first crown is on */
  chosen: number[];
  crown: number | null;
  /** whom it hardly picked, and when that is said (null: nobody stands out) */
  lucky: number[];
  luck: number | null;
  /** the summary comes up */
  end: number;
};

/** how long the stage turns round to somebody: the first, with a drum roll; the next one; from one of two equals to the other */
const DRUM = 1.3;
const ROUND = 1.05;
const HOP = 0.85;
/** how long it stays with them, and with the first of two equals */
const SAID = 2.7;
const STAY = 1.35;
/** more counters than this on top of each other are only stripes */
const MANY = 24;

export function planOf(stars: readonly Star[], awards: readonly Award[]): Plan {
  const hits = stars.map((s) => hitsOf(s.had));
  const n = Math.max(1, stars.length);
  const max = Math.max(0, ...hits);
  const stack = hits.map((h) => (max <= MANY || !h ? h : Math.max(1, Math.round((h * MANY) / max))));
  const most = Math.min(max, MANY);
  const tip = 1.85;
  const boom = 2.7;
  const gap = Math.min(0.14, 1.2 / n);
  const pop = stars.map((_, i) => boom + 0.3 + i * gap);
  // the more there are to come the quicker they come; once only the first is left they come slowly
  const beat = Math.min(0.4, Math.max(0.13, 2.5 / Math.max(1, most)));
  const winners = stack.filter((h) => h === most).length;
  const rise: number[] = [];
  let at = boom + 0.3 + n * gap + 0.6;
  for (let level = 1; level <= most; level++) {
    rise.push(at);
    const going = stack.filter((h) => h > level).length;
    if (going) at += going > winners ? beat : Math.min(0.55, beat * 1.7);
  }
  const top = at + 0.5;
  const chosen = awards.find((a) => a.key === "chosen")?.who ?? [];
  const lucky = awards.find((a) => a.key === "lucky")?.who ?? [];
  const stops: Stop[] = [];
  at = top;
  const visit = (key: Stop["key"], who: number[], first: number) => {
    who.forEach((i, k) => {
      const long = k ? HOP : first;
      stops.push({ i, at: at + long, long, key });
      at += long + (k < who.length - 1 ? STAY : SAID);
    });
    return who.length ? stops[stops.length - who.length].at : null;
  };
  const crown = visit("chosen", chosen, DRUM);
  const luck = visit("lucky", lucky, chosen.length ? ROUND : DRUM);
  // (nobody stands out at all: a moment to look at them)
  if (!stops.length) at += 1.2;
  return { hits, max, stack, most, mid: ringOf(stars.length ? stars.map(() => 1) : [1]).mid, tip, boom, pop, rise, step: Math.min(0.3, beat * 1.5), top, stops, chosen, crown, lucky, luck, end: at };
}

/** Whose moment it is, from when the stage sets off to them; null before the first. */
export function stopAt(p: Plan, t: number): Stop | null {
  let now: Stop | null = null;
  for (const s of p.stops) if (t >= s.at - s.long) now = s;
  return now;
}
/** When somebody gets their crown. */
export const crownOf = (p: Plan, i: number) => p.stops.find((s) => s.key === "chosen" && s.i === i)?.at ?? null;

/** What is said, and when (the page changes its words at these moments). */
export type Beat = "spin" | "race" | "turn" | "chosen" | "next" | "lucky" | "sum";
export function beatAt(p: Plan, t: number): Beat {
  if (t >= p.end) return "sum";
  const s = stopAt(p, t);
  if (s?.key === "lucky") return t >= p.luck! ? "lucky" : "next";
  if (s) return t >= p.crown! ? "chosen" : "turn";
  return t >= p.boom ? "race" : "spin";
}
/** When the next of them comes (null: there is none). */
export function nextBeat(p: Plan, t: number): number | null {
  const first = (key: Stop["key"]) => p.stops.filter((s) => s.key === key).slice(0, 1).flatMap((s) => [s.at - s.long, s.at]);
  return [p.boom, ...first("chosen"), ...first("lucky"), p.end].find((x) => x > t) ?? null;
}

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smooth = (x: number) => {
  const k = clamp(x);
  return k * k * (3 - 2 * k);
};
/** out past where it is going and back, landing on 1 */
export const spring = (x: number) => (x <= 0 ? 0 : 1 - Math.exp(-6.5 * x) * Math.cos(9 * x));

/** How high somebody's counters are at this moment, in counters: they come up one at a time, each a little past its place and back. */
export function levelAt(p: Plan, i: number, t: number): number {
  let k = 0;
  for (let j = 0; j < p.stack[i] && t > p.rise[j]; j++) {
    const x = (t - p.rise[j]) / p.step;
    // (a kick from under: quickly up, 12% too far, and settled)
    k += x >= 1.6 ? 1 : clamp(1 - Math.exp(-5 * x) * Math.cos(4.4 * x), 0, 1.2);
  }
  return k;
}
/** The number over somebody on so many of their counters. */
export const numberOn = (p: Plan, i: number, counters: number) => (counters >= p.stack[i] ? p.hits[i] : Math.round((p.hits[i] * counters) / p.stack[i]));
/** The number over their head: it changes as the counter knocks. */
export const countAt = (p: Plan, i: number, t: number) => numberOn(p, i, p.rise.slice(0, p.stack[i]).filter((x) => t >= x + p.step * 0.3).length);

/* how the stage turns: degrees, clockwise as the wheel does; whoever is at 180 stands in front */
const FAST = 1500;
const SLOW = 34;
/** The turn that brings this slice to the front, not less than `least` on from here. */
export const toFront = (mid: number, now: number, least: number) => {
  const want = 180 - mid;
  return want + 360 * Math.ceil((now + least - want) / 360);
};

/** Where it is turned to at `t` before the summary, from `from` when it began, and how fast it goes (deg/s). */
export function turnAt(p: Plan, from: number, t: number): { turned: number; speed: number } {
  let a = from;
  const go: { at: number; long: number; v0: number; v1: number; to?: number; least?: number }[] = [
    { at: 0.35, long: 1.3, v0: 0, v1: FAST },
    { at: 1.65, long: p.boom - 0.15 - 1.65, v0: FAST, v1: FAST },
    { at: p.boom - 0.15, long: 1.1, v0: FAST, v1: SLOW },
    // (until it is somebody's moment; when it is nobody's it just goes on)
    { at: p.boom + 0.95, long: (p.stops.length ? p.top : p.end) - p.boom - 0.95, v0: SLOW, v1: SLOW },
  ];
  // (the first is found going on round; from one to the next it is the short way)
  p.stops.forEach((s, k) => go.push({ at: s.at - s.long, long: s.long, v0: k ? 0 : SLOW, v1: 0, to: p.mid[s.i], least: k ? -180 : 60 }));
  let speed = 0;
  for (const s of go) {
    if (t <= s.at) break;
    const u = Math.min(1, (t - s.at) / s.long);
    if (s.to !== undefined) {
      const to = toFront(s.to, a, s.least!);
      const T = s.long;
      const [u2, u3] = [u * u, u * u * u];
      const at = a * (2 * u3 - 3 * u2 + 1) + s.v0 * T * (u3 - 2 * u2 + u) + to * (3 * u2 - 2 * u3);
      speed = u < 1 ? (a * (6 * u2 - 6 * u) + s.v0 * T * (3 * u2 - 4 * u + 1) + to * (6 * u - 6 * u2)) / T : 0;
      if (u < 1) return { turned: at, speed };
      a = to;
      continue;
    }
    a += s.long * (s.v0 * u + (s.v1 - s.v0) * (u * u * u - (u * u * u * u) / 2));
    speed = s.v0 + (s.v1 - s.v0) * smooth(u);
    if (u < 1) break;
  }
  return { turned: a, speed };
}
