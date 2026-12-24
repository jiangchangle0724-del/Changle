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
 */
import { alongside, settlement, sinceSquare, type Ledger, type Settlement, type Step } from "./core";

/**
 * The box the picture is laid out in (SVG units: on a phone about one each to a pixel), its parts'
 * sizes (`grip`: how tall what a thumb can take an amount by is), and the most transfers it draws
 * (past eight a picture says less than the list under it).
 */
export const GRAPH = { width: 320, row: 72, pad: 22, r: 18, labelH: 24, grip: 44, most: 8, full: 12 };

/** Is a picture of this many transfers drawn? One is too (2026-12-21): with two people it is the whole of it, and it can be pushed across. (`full`: with those already made beside a plan's own `most`.) */
export const drawable = (transfers: number) => transfers >= 1 && transfers <= GRAPH.full;

/** Your own transfers first (what you pay, then what comes to you), the others' after them, each lot in the plan's order. */
export function mineFirst(plan: Settlement, me: string | undefined): Settlement {
  if (!me || plan.steps.length < 2) return plan;
  const rank = (s: Step) => (s.from === me ? 0 : s.to === me ? 1 : 2);
  const steps = [...plan.steps].sort((a, b) => rank(a) - rank(b));
  return steps.every((s, i) => s === plan.steps[i]) ? plan : { ...plan, steps };
}

/**
 * What is drawn of a plan: all of it while a picture can hold it, or else only your own part; and beside it what has
 * been paid already that isn't one of its steps (this round's: since everyone was last square), the latest first,
 * while there is room. Several from one to the same other are one line, their sum. One that would send the picture
 * round in a circle (somebody paid back, who now owes again) is left to the list under it.
 */
export function pictured(plan: Settlement, me: string | undefined, ledger?: Ledger): Settlement {
  const mine = (s: { from: string; to: string }) => s.from === me || s.to === me;
  // (what was ticked on this visit keeps its place in the list, SettleView. Once the plan is worked out afresh it is no step of the
  // plan's own any more: in the picture it is one more that has been paid. Steve's of 12-24 had amounts over faces for want of this)
  const ticked = ledger && plan.steps.some((s) => s.paid) && settlement(ledger).others.length ? new Set(plan.steps.map((s) => s.paid)) : new Set();
  const own = ticked.size ? plan.steps.filter((s) => !s.paid) : plan.steps;
  const cut = own.length > GRAPH.most;
  if (cut && !me) return { ...plan, steps: [], others: [] };
  const steps = cut ? own.filter(mine) : own;
  const made = ledger ? alongside(ledger, ticked.size ? { ...plan, others: sinceSquare(ledger).filter((t) => ticked.has(t.id) || plan.others.some((o) => o.id === t.id)) } : plan).filter((t) => !cut || mine(t)) : [];
  const paid: Step[] = [];
  for (const t of made.reverse()) {
    const same = paid.find((s) => s.from === t.from && s.to === t.to);
    if (same) {
      same.amount += t.amount;
      same.late = (same.late ?? 0) + (t.late ?? 0);
    } else if (steps.length + paid.length < GRAPH.full && level([...steps, ...paid, t])) paid.push({ from: t.from, to: t.to, amount: t.amount, paid: t.id, ...(t.late ? { late: t.late } : {}) });
  }
  return cut || paid.length || ticked.size || plan.others.length ? { ...plan, steps: [...steps, ...paid.reverse()], others: [] } : plan;
}

/** Can these be drawn in three columns, those who pay, those who do both, those who are paid: nobody who does both pays another who does. */
function level(steps: { from: string; to: string }[]): boolean {
  const pays = new Set(steps.map((s) => s.from));
  const gets = new Set(steps.map((s) => s.to));
  return !steps.some((s) => gets.has(s.from) && pays.has(s.to));
}

export type GraphNode = { id: string; side: "from" | "to"; x: number; y: number };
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
export function nameUnder(name: string): string {
  const chars = [...name.trim()];
  const width = (c: string) => (WIDE.test(c) ? 2 : 1);
  if (chars.reduce((n, c) => n + width(c), 0) <= 10) return name.trim();
  let kept = "";
  let room = 8;
  for (const c of chars) {
    if (width(c) > room) break;
    room -= width(c);
    kept += c;
  }
  return `${kept.trimEnd()}…`;
}

/** About how wide a name is under its face, in the picture's small type. */
export const nameWide = (name: string): number => [...nameUnder(name)].reduce((w, c) => w + (WIDE.test(c) ? 12 : 6.8), 0);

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
 * The picture of a plan, or null when there is none to draw: no transfer, or more than GRAPH.full. `roster` is the ledger's people in its order, which breaks
 * ties in where they go (`me`, before everyone); `labelWidth` says how wide an amount's pill is, for its text, and
 * `nameWidth` how wide the name under a face, so that no amount lies on one.
 */
export function graphOf(plan: Settlement, roster: string[], labelWidth: (step: number) => number, me?: string, nameWidth: (id: string) => number = () => 0): Graph | null {
  if (!drawable(plan.steps.length)) return null;
  let best: { graph: Graph; clear: number } | undefined;
  for (const room of ROOMS) {
    const made = laidOut(plan.steps, roster, labelWidth, me, nameWidth, room);
    if (!best || made.clear > best.clear) best = made;
    if (best.clear === 2) break;
  }
  return best!.graph;
}

/** One go at it, in this much room. `clear`: 2, every amount clear of the others, of every face and of the names under them; 1, but for a name; 0, not. */

function laidOut(steps: Step[], roster: string[], labelWidth: (step: number) => number, me: string | undefined, nameWidth: (id: string) => number, room: Room): { graph: Graph; clear: number } {
  const { pad, r, labelH } = GRAPH;
  // (a column longer than a phone is tall, those who have paid still in it, stands a little closer together)
  const rowOf = (n: number) => Math.round(GRAPH.row * room.row * (n > GRAPH.most ? 0.84 : 1));
  let width = GRAPH.width;
  const paying = new Set(steps.map((s) => s.from));
  // Who pays whom makes one or more trees (the fewest transfers never go round in a circle). Each
  // tree gets rows of its own, so no curve crosses into another's; within one, its people go down in
  // the order a walk along it from one end of its longest path meets them, the near ones before the
  // far, so a tree that is a line with people hanging off it (most plans) has no curve crossing.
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
    const row = rowOf(most);
    const tall = (most - 1) * row;
    const put = (ids: string[], side: "from" | "to", x: number) => ids.forEach((id, i) => nodes.push({ id, side, x, y: tall / 2 + (i - (ids.length - 1) / 2) * row }));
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
    const row = rowOf(rows);
    // (room under the lowest face for its name)
    height = 2 * pad + (rows - 1) * row + 2 * r + 14;
    let first = 0;
    for (const b of blocks) {
      const tall = Math.max(b.froms.length, b.tos.length);
      // (the shorter side in the middle of the taller: two who pay one fan in to halfway between them)
      const put = (ids: string[], side: "from" | "to", x: number) => ids.forEach((id, i) => nodes.push({ id, side, x, y: pad + r + (first + (tall - ids.length) / 2 + i) * row }));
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
