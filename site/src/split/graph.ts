/**
 * 结清关系图 (2026-12-02, Steve's fifth of eight): the plan to square up as a picture of who pays
 * whom. Those who pay on the left and those paid on the right, each as their face with their name
 * under it; from each one who pays, a curve to each one they pay, with how much on it, faint and
 * checked once it is paid. Worked out here as numbers in a box 320 wide (where each face sits, each
 * curve, where its amount goes, nudged along its curve so no two amounts sit on each other);
 * SettleGraph (SettleView.tsx) draws it in SVG, as wide as the page.
 */
import type { Settlement } from "./core";

/**
 * The box the picture is laid out in (SVG units: on a phone about one each to a pixel), its parts'
 * sizes (`grip`: how tall what a thumb can take an amount by is), and the most transfers it draws
 * (past eight a picture says less than the list under it).
 */
export const GRAPH = { width: 320, row: 72, pad: 22, r: 18, labelH: 24, grip: 44, most: 8 };

/** Is a plan of this many transfers drawn? One is too (2026-12-21): with two people it is the whole of it, and it can be pushed across. */
export const drawable = (transfers: number) => transfers >= 1 && transfers <= GRAPH.most;

export type GraphNode = { id: string; side: "from" | "to"; x: number; y: number };
export type GraphEdge = {
  /** which of the plan's steps it is */
  step: number;
  from: GraphNode;
  to: GraphNode;
  /** the curve, from the edge of one face to the edge of the other (an SVG path) */
  path: string;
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

/** A point on a cubic curve. */
const at = (t: number, p0: number, p1: number, p2: number, p3: number) => (1 - t) ** 3 * p0 + 3 * (1 - t) ** 2 * t * p1 + 3 * (1 - t) * t ** 2 * p2 + t ** 3 * p3;

/**
 * The picture of a plan, or null when there is none to draw: no transfer, or more than GRAPH.most. `roster` is the ledger's people in its order, which breaks
 * ties in where they go; `labelWidth` says how wide an amount's pill is, for its text.
 */
export function graphOf(plan: Settlement, roster: string[], labelWidth: (step: number) => number): Graph | null {
  const steps = plan.steps;
  if (!drawable(steps.length)) return null;
  const { row, pad, r, labelH } = GRAPH;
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
  // 都转给一个人 (2026-12-20): someone who is paid and pays on (the one everyone settles with)
  // stands in the middle, those who pay them on the left, those they pay on the right
  // (only when every transfer is theirs: anything else keeps to the trees above)
  const hub = steps.find((s) => paying.has(s.to))?.to;
  const via = hub !== undefined && steps.every((s) => s.from === hub || s.to === hub) ? hub : undefined;
  const rows = via
    ? Math.max(steps.filter((s) => s.to === via).length, steps.filter((s) => s.from === via).length)
    : blocks.reduce((a, b) => a + Math.max(b.froms.length, b.tos.length), 0);
  // (room under the lowest face for its name)
  const height = 2 * pad + (rows - 1) * row + 2 * r + 14;
  // (through one person the amounts have half the width each, between a face and the middle one: the
  // box widens until the widest fits there with room either side, and the page draws it a little
  // smaller; an amount on its pill never sits on a face, 2026-12-20)
  if (via) {
    const widest = Math.max(...steps.map((_, i) => labelWidth(i)));
    width = Math.max(GRAPH.width, Math.ceil(2 * (widest + 12 + pad + 3 * r)));
  }
  const nodes: GraphNode[] = [];
  let first = 0;
  const put = (ids: string[], side: "from" | "to", x: number, tall: number) => ids.forEach((id, i) => nodes.push({ id, side, x, y: pad + r + (first + (tall - ids.length) / 2 + i) * row }));
  if (via) {
    put(steps.filter((s) => s.to === via).map((s) => s.from), "from", pad + r, rows);
    put([via], "to", width / 2, rows);
    put(steps.filter((s) => s.from === via).map((s) => s.to), "to", width - pad - r, rows);
  } else
    for (const b of blocks) {
      const tall = Math.max(b.froms.length, b.tos.length);
      // (the shorter side in the middle of the taller: two who pay one fan in to halfway between them)
      put(b.froms, "from", pad + r, tall);
      put(b.tos, "to", width - pad - r, tall);
      first += tall;
    }
  // (the one in the middle is found by either side: they are paid, and they pay)
  const node = (id: string, side: "from" | "to") => nodes.find((n) => n.id === id && n.side === side) ?? nodes.find((n) => n.id === id)!;
  const edges: GraphEdge[] = steps.map((s, i) => {
    const a = node(s.from, "from");
    const b = node(s.to, "to");
    const x0 = a.x + r + 4;
    const x3 = b.x - r - 6;
    const mid = (x0 + x3) / 2;
    const path = `M ${x0} ${a.y} C ${mid} ${a.y}, ${mid} ${b.y}, ${x3} ${b.y}`;
    return { step: i, from: a, to: b, path, label: { x: mid, y: (a.y + b.y) / 2, w: labelWidth(i) }, paid: !!s.paid };
  });
  // Each amount in the middle of its curve, or the nearest place along it clear of the others: the
  // flattest curves first, as theirs can only move sideways, and where one has nowhere clear left,
  // back to move an earlier one along. (A few thousand tries at most; past that, each in the first
  // place clear of those before it, or its middle.)
  type Box = { x: number; y: number; w: number };
  const meet = (p: Box, q: Box) => Math.abs(p.x - q.x) < (p.w + q.w) / 2 + 4 && Math.abs(p.y - q.y) < labelH + 2;
  const order = [...edges].sort((p, q) => Math.abs(p.to.y - p.from.y) - Math.abs(q.to.y - q.from.y) || p.step - q.step);
  const spots = order.map((e) => {
    const x0 = e.from.x + r + 4;
    const x3 = e.to.x - r - 6;
    const mid = (x0 + x3) / 2;
    return [0.5, 0.4, 0.6, 0.32, 0.68, 0.25, 0.75, 0.19, 0.81].map((t) => ({ x: at(t, x0, mid, mid, x3), y: at(t, e.from.y, e.from.y, e.to.y, e.to.y), w: e.label.w }));
  });
  const chosen: Box[] = [];
  let tries = 0;
  const fit = (k: number): boolean =>
    k === order.length || spots[k].some((spot) => ++tries < 4000 && chosen.slice(0, k).every((c) => !meet(c, spot)) && ((chosen[k] = spot), fit(k + 1)));
  if (fit(0)) order.forEach((e, k) => (e.label = chosen[k]));
  else order.forEach((e, k) => (e.label = spots[k].find((spot) => order.slice(0, k).every((o) => !meet(o.label, spot))) ?? e.label));
  return { width, height, nodes, edges };
}
