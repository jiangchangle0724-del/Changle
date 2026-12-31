/**
 * 结清关系图 (2026-12-02, Steve's fifth of eight): the plan to square up as a picture of who pays
 * whom. Those who pay on the left and those paid on the right, each as their face with their name
 * under it; from each one who pays, a curve to each one they pay, with how much on it, faint and
 * checked once it is paid. Worked out here as numbers in a box 320 wide (where each face sits, each
 * curve, where its amount goes, nudged along its curve so no two amounts sit on each other);
 * SettleGraph (Flow.tsx) draws it in SVG, as wide as the page.
 *
 * Whoever has paid stays in it (Steve, 2026-12-22: two of six had, and were gone from the picture; one of them had
 * paid a third straight, so what he was to pass on was less, and nothing said why). So it draws more than a
 * plan: somebody paid by some who pays others stands in the middle, and a payment that never went through them
 * goes round.
 *
 * Everybody is in it, however many they are (Steve, 2026-12-25: of fourteen who still had to pay he saw the six who pay
 * him, and took the rest for forgotten). Past eight lines it is a crowd's (`crowdOf`): a row to a line, the name beside a
 * smaller face, the amounts under each other, and each line from there to whoever is paid.
 *
 * Those who are one (代付, cover.ts; Steve, 2026-12-30: 在主界面会把他们两个人合成同一个) are one face in it, whichever of them
 * paid what, and what one of them gave the other isn't drawn.
 */
import { alongside, headOf, settlement, sinceSquare, type Ledger, type Settlement, type Step } from "./core";

/**
 * The box the picture is laid out in (SVG units: on a phone about one each to a pixel), its parts'
 * sizes (`grip`: how tall what a thumb can take an amount by is), the most lines it draws one face
 * under the other (`most`; past that, a crowd's), and the most there can be at all: a ledger's thirty people,
 * each with something to pay, and as many payments made.
 */
export const GRAPH = { width: 320, row: 72, pad: 22, r: 18, labelH: 24, grip: 44, most: 8, full: 60 };
/** The room a check takes before an amount that has been paid. */
export const CHECK = 13;
/** A crowd's rows, faces and lines: how far apart two people stand, two lines from one of them, and two who are paid (their names under them); closer past fourteen lines. `gap`: from the amounts to whoever is paid, `near` with somebody in between. */
const CROWD = { row: 38, r: 14, many: 14, close: 33, small: 12, lane: 28, payee: 64, gap: 44, near: 30 };

/** Is a picture of this many transfers drawn? One is too (2026-12-21): with two people it is the whole of it, and it can be pushed across. */
export const drawable = (transfers: number) => transfers >= 1 && transfers <= GRAPH.full;

/** Your own transfers first (what you pay, then what comes to you), the others' after them, each lot in the plan's order. `me`: you, or whoever pays for you. */
export function mineFirst(plan: Settlement, me: string | undefined): Settlement {
  if (!me || plan.steps.length < 2) return plan;
  const rank = (s: Step) => (s.from === me ? 0 : s.to === me ? 1 : 2);
  const steps = [...plan.steps].sort((a, b) => rank(a) - rank(b));
  return steps.every((s, i) => s === plan.steps[i]) ? plan : { ...plan, steps };
}

/**
 * What is drawn of a plan: all of it, and beside it what has been paid already that isn't one of its steps (this round's:
 * since everyone was last square), the latest first, while there is room. Several from one to the same other are one line,
 * their sum. One that would send the picture round in a circle (somebody paid back, who now owes again) is left to the
 * list under it. Those who are one stand where whoever pays for them does.
 */
export function pictured(plan: Settlement, ledger?: Ledger): Settlement {
  const one = !!ledger?.entries.some((e) => e.kind === "expense" && e.covers && e.gone === undefined);
  const all = drawnOf(plan, ledger);
  if (!one || !ledger) return all;
  const as = (s: Step): Step => ({ ...s, from: headOf(ledger, s.from), to: headOf(ledger, s.to) });
  return { ...all, steps: all.steps.map(as).filter((s) => s.from !== s.to) };
}

function drawnOf(plan: Settlement, ledger?: Ledger): Settlement {
  const who = (id: string) => (ledger ? headOf(ledger, id) : id);
  // (what was ticked on this visit keeps its place in the list, SettleView. Once the plan is worked out afresh it is no step of the
  // plan's own any more: in the picture it is one more that has been paid. Steve's of 12-24 had amounts over faces for want of this)
  const ticked = ledger && plan.steps.some((s) => s.paid) && settlement(ledger).others.length ? new Set(plan.steps.map((s) => s.paid)) : new Set();
  const steps = ticked.size ? plan.steps.filter((s) => !s.paid) : plan.steps;
  const made = ledger ? alongside(ledger, ticked.size ? { ...plan, others: sinceSquare(ledger).filter((t) => ticked.has(t.id) || plan.others.some((o) => o.id === t.id)) } : plan) : [];
  const paid: Step[] = [];
  for (const t of made.reverse()) {
    const [from, to] = [who(t.from), who(t.to)];
    if (from === to) continue;
    const same = paid.find((s) => s.from === from && s.to === to);
    if (same) {
      same.amount += t.amount;
      same.late = (same.late ?? 0) + (t.late ?? 0);
    } else if (steps.length + paid.length < GRAPH.full && level([...steps.map((s) => ({ from: who(s.from), to: who(s.to) })), ...paid, { from, to }])) paid.push({ from, to, amount: t.amount, paid: t.id, ...(t.late ? { late: t.late } : {}) });
  }
  return paid.length || ticked.size || plan.others.length ? { ...plan, steps: [...steps, ...paid.reverse()], others: [] } : plan;
}

/** Can these be drawn in three columns, those who pay, those who do both, those who are paid: nobody who does both pays another who does. */
function level(steps: { from: string; to: string }[]): boolean {
  const pays = new Set(steps.map((s) => s.from));
  const gets = new Set(steps.map((s) => s.to));
  return !steps.some((s) => gets.has(s.from) && pays.has(s.to));
}

/** `r`: how big the face is. `name`: where their name goes, under the face, or beside it (its middle line and the end that is at the face). */
export type GraphNode = { id: string; side: "from" | "to"; x: number; y: number; r: number; name: "under" | "before" | "after" };
export type GraphEdge = {
  /** which of the plan's steps it is */
  step: number;
  from: GraphNode;
  to: GraphNode;
  /** the curve, from the edge of one face to the edge of the other (an SVG path), and where its arrowhead points */
  path: string;
  tip: { x: number; y: number };
  /** where its amount sits (its middle), and how wide */
  label: { x: number; y: number; w: number };
  paid: boolean;
};
export type Graph = { width: number; height: number; nodes: GraphNode[]; edges: GraphEdge[] };

/** Characters as wide as two letters: Chinese, Japanese, Korean, full-width forms and emoji. */
const WIDE = /[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe4f\uff00-\uff60\uffe0-\uffe6]|\p{Extended_Pictographic}/u;

/**
 * A name as it goes under its face: whole up to ten letters' width (five Chinese characters, ten
 * letters), else as much as eight letters' width and "…" (欧阳娜娜…, Bartholo…), so a long name
 * stays inside the picture at any size (2026-12-20; it was cut at five characters of either kind,
 * too wide in Chinese and too short in letters). The list under the picture says it whole.
 */
export const nameUnder = (name: string): string => cutTo(name, 10);

/** A name whole up to `most` letters' width, or as much of it as leaves room for "…". */
export function cutTo(name: string, most: number): string {
  const chars = [...name.trim()];
  const width = (c: string) => (WIDE.test(c) ? 2 : 1);
  if (chars.reduce((n, c) => n + width(c), 0) <= most) return name.trim();
  let kept = "";
  let room = most - 2;
  for (const c of chars) {
    if (width(c) > room) break;
    room -= width(c);
    kept += c;
  }
  return `${kept.trimEnd()}…`;
}

/** About how wide some words are in the picture's small type. */
export const textWide = (text: string): number => [...text].reduce((w, c) => w + (WIDE.test(c) ? 12 : 6.8), 0);
/** About how wide a name is under its face. */
export const nameWide = (name: string): number => textWide(nameUnder(name));

/** A point on a cubic curve. */
const at = (t: number, p0: number, p1: number, p2: number, p3: number) => (1 - t) ** 3 * p0 + 3 * (1 - t) ** 2 * t * p1 + 3 * (1 - t) * t ** 2 * p2 + t ** 3 * p3;

/** A curve that leaves one level and comes in at another, through any number of points: as a path, and where it is at `t`. */
function curve(points: { x: number; y: number }[]) {
  const pieces = points.slice(1).map((b, i) => ({ a: points[i], b, mid: (points[i].x + b.x) / 2 }));
  return {
    path: `M ${points[0].x} ${points[0].y} ${pieces.map(({ a, b, mid }) => `C ${mid} ${a.y}, ${mid} ${b.y}, ${b.x} ${b.y}`).join(" ")}`,
    at: (t: number) => {
      const i = Math.min(pieces.length - 1, Math.floor(t * pieces.length));
      const { a, b, mid } = pieces[i];
      const u = t * pieces.length - i;
      return { x: at(u, a.x, mid, mid, b.x), y: at(u, a.y, a.y, b.y, b.y) };
    },
  };
}

/** Room for an amount: how much taller than usual a picture's rows are, how much wider its box may be, and whether what goes round the middle goes round everyone. */
type Room = { row: number; wide: number; far: boolean };
/** Tried in turn until no amount sits on another: as it is, then with more and more room (2026-12-22: with what has been paid in it too, eight people's picture can hold a dozen amounts). */
const ROOMS: Room[] = [
  { row: 1, wide: 1, far: false },
  { row: 1, wide: 1.15, far: false },
  { row: 1.2, wide: 1.15, far: false },
  { row: 1.2, wide: 1.15, far: true },
  { row: 1.4, wide: 1.15, far: false },
  { row: 1.4, wide: 1.15, far: true },
  { row: 1.7, wide: 1.25, far: true },
];

/**
 * The picture of a plan, or null when there is none to draw. `roster` is the ledger's people in its order, which breaks
 * ties in where they go (`me`, before everyone); `labelWidth` says how wide an amount's pill is, for its text, and
 * `nameWidth` how wide the name under a face, so that no amount lies on one.
 */
export function graphOf(plan: Settlement, roster: string[], labelWidth: (step: number) => number, me?: string, nameWidth: (id: string) => number = () => 0): Graph | null {
  if (!drawable(plan.steps.length)) return null;
  if (plan.steps.length > GRAPH.most) return crowdOf(plan.steps, roster, labelWidth, me, nameWidth);
  let best: { graph: Graph; clear: number } | undefined;
  for (const room of ROOMS) {
    const made = laidOut(plan.steps, roster, labelWidth, me, nameWidth, room);
    if (!best || made.clear > best.clear) best = made;
    if (best.clear === 2) break;
  }
  return best!.graph;
}

/**
 * Who pays whom makes one or more trees (the fewest transfers never go round in a circle), each a block of its own, so no
 * curve crosses into another's. Within one its people go down in the order a walk along it from one end of its longest path
 * meets them, the near ones before the far, so a tree that is a line with people hanging off it (most plans) has no curve
 * crossing.
 */
function inOrder(steps: { from: string; to: string }[], roster: string[], paying = new Set(steps.map((s) => s.from))): { froms: string[]; tos: string[] }[] {
  const next = new Map<string, string[]>();
  const join = (a: string, b: string) => next.set(a, [...(next.get(a) ?? []), ...(next.get(a)?.includes(b) ? [] : [b])]);
  for (const st of steps) {
    join(st.from, st.to);
    join(st.to, st.from);
  }
  const rank = (id: string) => roster.indexOf(id);
  // (each walk keeps to what it hasn't been through, so even a plan that did go round can't loop)
  /** How far a tree goes on from `n` without going back through `been`: 0 for a leaf. */
  const reach = (n: string, been: Set<string>): number => {
    const on = (next.get(n) ?? []).filter((x) => !been.has(x));
    return Math.max(0, ...on.map((x) => 1 + reach(x, new Set([...been, n]))));
  };
  /** The farthest from `n`, and how far. */
  const farthest = (n: string, been = new Set<string>([n]), far = 0): [string, number] =>
    (next.get(n) ?? [])
      .filter((x) => !been.has(x))
      .reduce<[string, number]>((best, x) => {
        const got = farthest(x, new Set([...been, x]), far + 1);
        return got[1] > best[1] || (got[1] === best[1] && rank(got[0]) < rank(best[0])) ? got : best;
      }, [n, far]);
  const seen = new Set<string>();
  const blocks: { froms: string[]; tos: string[] }[] = [];
  for (const id of roster) {
    if (!next.has(id) || seen.has(id)) continue;
    const order: string[] = [];
    const walk = (n: string) => {
      seen.add(n);
      order.push(n);
      const on = (next.get(n) ?? []).filter((x) => !seen.has(x)).sort((a, b) => reach(a, new Set([n])) - reach(b, new Set([n])) || rank(a) - rank(b));
      for (const x of on) if (!seen.has(x)) walk(x);
    };
    walk(farthest(farthest(id)[0])[0]);
    blocks.push({ froms: order.filter((n) => paying.has(n)), tos: order.filter((n) => !paying.has(n)) });
  }
  return blocks;
}

/** As near as they can stand to where each would like to, in this order, each with as much room as it takes (`tall`). */
function spread(want: number[], tall: number[]): number[] {
  // (how far down each stands if all of them stand one on the other)
  const on = tall.map((_, i) => tall.slice(0, i).reduce((p, q, k) => p + q / 2 + tall[k + 1] / 2, 0));
  // (those too close to each other share one place, the middle of what they want, and stand around it)
  const heaps: { sum: number; n: number }[] = [];
  want.forEach((y, i) => {
    heaps.push({ sum: y - on[i], n: 1 });
    while (heaps.length > 1 && heaps.at(-2)!.sum / heaps.at(-2)!.n > heaps.at(-1)!.sum / heaps.at(-1)!.n) {
      const last = heaps.pop()!;
      heaps.at(-1)!.sum += last.sum;
      heaps.at(-1)!.n += last.n;
    }
  });
  return heaps.flatMap((h) => Array.from({ length: h.n }, () => h.sum / h.n)).map((y, i) => y + on[i]);
}

/**
 * A crowd's picture (Steve, 2026-12-25). Those who pay down the left, their names beside their faces, a line to each payment;
 * the amounts under each other, right by whoever pays, where no two can meet; and from there every line to whoever is paid,
 * on the right. With somebody in the middle (都转给一个人) the lines come in to them, and what they pass on goes out on the
 * other side. Your own at the top where the lines allow it.
 */
function crowdOf(steps: Step[], roster: string[], labelWidth: (step: number) => number, me: string | undefined, nameWidth: (id: string) => number): Graph {
  const { r: R, labelH } = GRAPH;
  const many = steps.length > CROWD.many;
  const [r, row] = many ? [CROWD.small, CROWD.close] : [CROWD.r, CROWD.row];
  const rank = (id: string) => (id === me ? -1 : roster.indexOf(id));
  const paying = new Set(steps.map((s) => s.from));
  const paid = new Set(steps.map((s) => s.to));
  const middle = roster.filter((id) => paying.has(id) && paid.has(id)).sort((a, b) => rank(a) - rank(b));
  let left: string[];
  let right: string[];
  if (middle.length) {
    // (whoever pays past the middle one goes under those who pay them, the line under the middle one's name; those who pay
    // the same person stand together)
    right = roster.filter((id) => paid.has(id) && !paying.has(id)).sort((a, b) => rank(a) - rank(b));
    const place = [...middle, ...right];
    const mean = (id: string) => {
      const to = steps.filter((s) => s.from === id).map((s) => place.indexOf(s.to));
      return to.reduce((p, q) => p + q, 0) / to.length;
    };
    left = roster.filter((id) => paying.has(id) && !paid.has(id)).sort((a, b) => mean(a) - mean(b) || rank(a) - rank(b));
  } else {
    // (by the lines that join somebody new only: a walk along what is no tree could take for ever)
    const root = new Map<string, string>();
    const top = (id: string): string => (root.has(id) ? top(root.get(id)!) : id);
    const joins = steps.filter((s) => top(s.from) !== top(s.to) && !!root.set(top(s.from), top(s.to)));
    const blocks = inOrder(joins, roster, paying).map((b) => {
      const at = b.froms.includes(me!) ? [b.froms.indexOf(me!), b.froms.length] : [b.tos.indexOf(me!), b.tos.length];
      return at[0] * 2 > at[1] - 1 ? { froms: [...b.froms].reverse(), tos: [...b.tos].reverse() } : b;
    });
    blocks.sort((a, b) => Number([...b.froms, ...b.tos].includes(me!)) - Number([...a.froms, ...a.tos].includes(me!)));
    left = blocks.flatMap((b) => b.froms);
    right = blocks.flatMap((b) => b.tos);
  }
  const order = [...middle, ...right];
  /** where each line leaves for whoever it is to: level with its amount */
  const lane = new Map<number, number>();
  const own = (id: string) => steps.flatMap((s, i) => (s.from === id ? [i] : [])).sort((a, b) => order.indexOf(steps[a].to) - order.indexOf(steps[b].to) || a - b);
  /** The room somebody's lines take, and the lines around them once they stand somewhere. */
  const room = (id: string) => (own(id).length - 1) * CROWD.lane;
  const lanes = (id: string, y: number) => own(id).forEach((i, k) => lane.set(i, y - room(id) / 2 + k * CROWD.lane));
  const y = new Map<string, number>();
  const stand = (id: string, at: number) => (y.set(id, at), lanes(id, at));
  // down the left: a row to a person, taller for one with several lines
  let down = 0;
  for (const id of left) {
    const tall = row + room(id);
    stand(id, down + tall / 2);
    down += tall;
  }
  /** Those who are paid, each about level with what comes to them. */
  const settle = (ids: string[], tall: (id: string) => number) => {
    const wants = new Map(
      ids.map((id) => {
        const from = steps.flatMap((s, i) => (s.to === id && lane.has(i) ? [lane.get(i)!] : []));
        return [id, from.length ? from.reduce((p, q) => p + q, 0) / from.length : down / 2];
      }),
    );
    const sorted = middle.length ? [...ids].sort((a, b) => wants.get(a)! - wants.get(b)! || rank(a) - rank(b)) : ids;
    spread(sorted.map((id) => wants.get(id)!), sorted.map(tall)).forEach((v, i) => stand(sorted[i], v));
  };
  settle(middle, (id) => Math.max(CROWD.payee, row + room(id)));
  // (more than a handful paid: their names beside them too)
  const beside = right.length > 6;
  settle(right, () => (beside ? row : CROWD.payee));
  // across: names, faces, amounts, the lines on their way, whoever is paid
  const widest = (of: number[]) => Math.max(0, ...of);
  // (a name beside a face has room to be a size up, as it is where the picture is drawn small: split.css, is-narrow)
  const named = (id: string) => nameWidth(id) * 1.17;
  // (with room for the check each will have once it is paid: marking one moves nobody)
  const amounts = (ids: string[]) => widest(steps.flatMap((s, i) => (ids.includes(s.from) ? [labelWidth(i) + (s.paid ? 0 : CHECK)] : [])));
  /** From a face to its amounts and past them: where its line leaves it, where it is level, and where it goes on from. */
  const out = (from: number, clear: number, ids: string[]) => ({ start: from, flat: from + clear, goes: from + clear + amounts(ids) + 4 });
  const face = 2 + widest(left.map(named)) + 6 + r;
  const first = out(face + r + 3, 8, left);
  const half = (id: string) => Math.max(R, named(id) / 2);
  const rim = (beside ? r + 6 + widest(right.map(named)) : widest(right.map(half))) + 4;
  const Rr = beside ? r : R;
  let end = first.goes + CROWD.gap + 6 + Rr;
  let mid = 0;
  let second = first;
  if (middle.length) {
    // (their name is under them, so amounts over and under each other start past it)
    const fans = middle.some((id) => own(id).length > 1);
    mid = first.goes + CROWD.near + 6 + R;
    second = out(mid + R + 4, fans ? Math.max(8, widest(middle.map(half)) + 4 - R) : 8, middle);
    end = second.goes + (fans ? 34 : 6) + 20 + Rr;
  }
  // (narrower than a phone: whoever is paid goes out to the edge)
  const wide = Math.max(end, GRAPH.width - rim) - end;
  if (middle.length) {
    mid += wide / 2;
    second = { start: second.start + wide / 2, flat: second.flat + wide / 2, goes: second.goes + wide / 2 };
  }
  end += wide;
  const nodes: GraphNode[] = [
    ...left.map((id) => ({ id, side: "from" as const, x: face, y: y.get(id)!, r, name: "before" as const })),
    ...middle.map((id) => ({ id, side: "to" as const, x: mid, y: y.get(id)!, r: R, name: "under" as const })),
    ...right.map((id) => ({ id, side: "to" as const, x: end, y: y.get(id)!, r: Rr, name: beside ? ("after" as const) : ("under" as const) })),
  ];
  const top = Math.min(...nodes.map((n) => n.y - n.r), ...[...lane.values()].map((v) => v - labelH / 2));
  const foot = Math.max(...nodes.map((n) => n.y + n.r + (n.name === "under" ? 20 : 0)), ...[...lane.values()].map((v) => v + labelH / 2));
  const shift = 8 - top;
  for (const n of nodes) n.y += shift;
  const at = new Map(nodes.map((n) => [n.id, n]));
  const stands = middle.map((id) => at.get(id)!).map((n) => ({ from: n.y - n.r - 8, to: n.y + n.r + 26 }));
  const edges = steps.map((s, i): GraphEdge => {
    const [a, b] = [at.get(s.from)!, at.get(s.to)!];
    const { start, flat, goes } = middle.includes(s.from) ? second : first;
    const level = lane.get(i)! + shift;
    // past whoever stands in the middle: level where nobody is in the way, or else over or under them
    const via: { x: number; y: number }[] = [];
    if (stands.length && !middle.includes(s.from) && !middle.includes(s.to)) {
      const free = [level, ...stands.flatMap((n) => [n.from, n.to])].filter((v) => stands.every((n) => v <= n.from || v >= n.to));
      via.push({ x: mid, y: free.reduce((best, v) => (Math.abs(v - level) < Math.abs(best - level) ? v : best)) });
    }
    const c = curve([{ x: start, y: a.y }, { x: flat, y: level }, { x: goes, y: level }, ...via, { x: b.x - b.r - 6, y: b.y }]);
    const w = labelWidth(i);
    return { step: i, from: a, to: b, path: c.path, tip: { x: b.x - b.r - 4, y: b.y }, label: { x: goes - 4 - w / 2, y: level, w }, paid: !!s.paid };
  });
  return { width: Math.ceil(end + rim), height: Math.ceil(foot + shift + 8), nodes, edges };
}

/** One go at it, in this much room. `clear`: 2, every amount clear of the others, of every face and of the names under them; 1, but for a name; 0, not. */

function laidOut(steps: Step[], roster: string[], labelWidth: (step: number) => number, me: string | undefined, nameWidth: (id: string) => number, room: Room): { graph: Graph; clear: number } {
  const { pad, r, labelH } = GRAPH;
  const rowOf = Math.round(GRAPH.row * room.row);
  let width = GRAPH.width;
  const paying = new Set(steps.map((s) => s.from));
  const rank = (id: string) => roster.indexOf(id);
  const blocks = inOrder(steps, roster);
  // 都转给一个人 (2026-12-20): whoever is paid and pays on (the one everyone settles with) stands in the
  // middle, those who only pay on the left, those who are only paid on the right
  const paidTo = new Set(steps.map((s) => s.to));
  const middle = roster.filter((id) => paying.has(id) && paidTo.has(id));
  const nodes: GraphNode[] = [];
  /** how high a payment that doesn't go through the middle passes it, by its step */
  const lanes = new Map<number, number>();
  let height: number;
  if (middle.length) {
    // (the amounts have half the width each, between a face and the middle one: the box widens until the
    // widest fits there with room either side, and the page draws it a little smaller; an amount on its
    // pill never sits on a face, 2026-12-20)
    const widest = Math.max(...steps.map((_, i) => labelWidth(i)));
    width = Math.max(GRAPH.width, Math.ceil(2 * (widest + 12 + pad + 3 * r))) * room.wide;
    const turn = (id: string) => (id === me ? -1 : rank(id));
    const inTurn = (ids: Set<string>) => [...ids].filter((id) => !middle.includes(id)).sort((x, y) => turn(x) - turn(y));
    const [left, right] = [inTurn(paying), inTurn(paidTo)];
    const most = Math.max(left.length, right.length, middle.length);
    const row = rowOf;
    const tall = (most - 1) * row;
    const put = (ids: string[], side: "from" | "to", x: number) => ids.forEach((id, i) => nodes.push({ id, side, x, y: tall / 2 + (i - (ids.length - 1) / 2) * row, r, name: "under" }));
    put(left, "from", pad + r);
    put(right, "to", width - pad - r);
    const y = new Map(nodes.map((n) => [n.id, n.y]));
    // (several in the middle: each about level with those they deal with)
    const about = (id: string) => {
      const near = steps.flatMap((s) => (s.from === id ? [y.get(s.to)] : s.to === id ? [y.get(s.from)] : [])).filter((v) => v !== undefined);
      return near.length ? near.reduce((p, q) => p + q, 0) / near.length : tall / 2;
    };
    put([...middle].sort((p, q) => about(p) - about(q) || turn(p) - turn(q)), "to", width / 2);
    // a payment that never went through the middle goes round it: over or under whoever stands there, whichever is nearer, one clear of the other
    const stood = nodes.filter((n) => middle.includes(n.id)).map((n) => ({ from: n.y - r - 4, to: n.y + r + 22 }));
    const half = labelH / 2 + 2;
    const round = steps.flatMap((s, i) => (middle.includes(s.from) || middle.includes(s.to) ? [] : [{ i, want: (y.get(s.from)! + y.get(s.to)!) / 2 }]));
    for (const { i, want } of round.sort((p, q) => Math.abs(p.want - tall / 2) - Math.abs(q.want - tall / 2) || p.i - q.i)) {
      const free = (v: number) => stood.every((b) => v + half <= b.from || v - half >= b.to);
      const over = Math.min(...nodes.map((n) => n.y - r), ...stood.map((b) => b.from)) - half;
      const under = Math.max(...nodes.map((n) => n.y + r + 22), ...stood.map((b) => b.to)) + half;
      const spots = room.far ? [over, under] : [want, ...stood.flatMap((b) => [b.from - half, b.to + half])].filter(free);
      const lane = spots.reduce((best, v) => (Math.abs(v - want) < Math.abs(best - want) || (Math.abs(v - want) === Math.abs(best - want) && v > best) ? v : best));
      lanes.set(i, lane);
      stood.push({ from: lane - half, to: lane + half });
    }
    // (everything a little way in from the edges, the ones that go round too)
    const top = Math.min(...nodes.map((n) => n.y - r), ...[...lanes.values()].map((v) => v - labelH / 2));
    const foot = Math.max(...nodes.map((n) => n.y + r + 14), ...[...lanes.values()].map((v) => v + labelH / 2 + 2));
    for (const n of nodes) n.y += pad - top;
    for (const [i, v] of lanes) lanes.set(i, v + pad - top);
    height = foot - top + 2 * pad;
  } else {
    const rows = blocks.reduce((n, b) => n + Math.max(b.froms.length, b.tos.length), 0);
    const row = rowOf;
    // (room under the lowest face for its name)
    height = 2 * pad + (rows - 1) * row + 2 * r + 14;
    let first = 0;
    for (const b of blocks) {
      const tall = Math.max(b.froms.length, b.tos.length);
      // (the shorter side in the middle of the taller: two who pay one fan in to halfway between them)
      const put = (ids: string[], side: "from" | "to", x: number) => ids.forEach((id, i) => nodes.push({ id, side, x, y: pad + r + (first + (tall - ids.length) / 2 + i) * row, r, name: "under" }));
      put(b.froms, "from", pad + r);
      put(b.tos, "to", width - pad - r);
      first += tall;
    }
  }
  // (whoever is in the middle is found by either side: they are paid, and they pay)
  const node = (id: string, side: "from" | "to") => nodes.find((n) => n.id === id && n.side === side) ?? nodes.find((n) => n.id === id)!;
  // (two between the same two, one paid and one still to come: side by side)
  const beside = (i: number) => {
    const same = steps.flatMap((s, k) => (s.from === steps[i].from && s.to === steps[i].to ? [k] : []));
    return (same.indexOf(i) - (same.length - 1) / 2) * (labelH + 4);
  };
  const curves = steps.map((s, i) => {
    const a = node(s.from, "from");
    const b = node(s.to, "to");
    const by = beside(i);
    const lane = lanes.get(i);
    return curve([{ x: a.x + r + 4, y: a.y + by }, ...(lane === undefined ? [] : [{ x: width / 2, y: lane }]), { x: b.x - r - 6, y: b.y + by }]);
  });
  const edges: GraphEdge[] = steps.map((s, i) => ({ step: i, from: node(s.from, "from"), to: node(s.to, "to"), path: curves[i].path, tip: { x: node(s.to, "to").x - r - 4, y: node(s.to, "to").y + beside(i) }, label: { ...curves[i].at(0.5), w: labelWidth(i) }, paid: !!s.paid }));
  // Each amount in the middle of its curve, or the nearest place along it clear of the others: the
  // flattest curves first, as theirs can only move sideways, and where one has nowhere clear left,
  // back to move an earlier one along. (A few thousand tries at most; past that, each in the first
  // place clear of those before it, or its middle.)
  type Box = { x: number; y: number; w: number };
  const meet = (p: Box, q: Box) => Math.abs(p.x - q.x) < (p.w + q.w) / 2 + 4 && Math.abs(p.y - q.y) < labelH + 2;
  const order = [...edges].sort((p, q) => Math.abs(p.to.y - p.from.y) - Math.abs(q.to.y - q.from.y) || p.step - q.step);
  // (never on a face, nor where a short name is under it; nor on a long one, where there is anywhere else to go)
  const apart = (p: Box, n: GraphNode) => Math.abs(p.x - n.x) - p.w / 2 - 2;
  const onFace = (p: Box) => nodes.some((n) => apart(p, n) < r && p.y + labelH / 2 > n.y - r - 2 && p.y - labelH / 2 < n.y + r + 18);
  const onName = (p: Box) => nodes.some((n) => apart(p, n) < nameWidth(n.id) / 2 && p.y + labelH / 2 > n.y + r + 4 && p.y - labelH / 2 < n.y + r + 18);
  let clear = 2;
  const spots = order.map((e) => {
    const all = [0.5, 0.4, 0.6, 0.32, 0.68, 0.25, 0.75, 0.19, 0.81].map((t) => ({ ...curves[e.step].at(t), w: e.label.w }));
    const off = all.filter((p) => !onFace(p));
    const free = off.filter((p) => !onName(p));
    if (!free.length) clear = Math.min(clear, off.length ? 1 : 0);
    return free.length ? free : off.length ? off : all;
  });
  const chosen: Box[] = [];
  let tries = 0;
  const fit = (k: number): boolean =>
    k === order.length || spots[k].some((spot) => ++tries < 4000 && chosen.slice(0, k).every((c) => !meet(c, spot)) && ((chosen[k] = spot), fit(k + 1)));
  if (fit(0)) order.forEach((e, k) => (e.label = chosen[k]));
  else {
    clear = 0;
    order.forEach((e, k) => (e.label = spots[k].find((spot) => order.slice(0, k).every((o) => !meet(o.label, spot))) ?? e.label));
  }
  return { graph: { width, height, nodes, edges }, clear };
}
