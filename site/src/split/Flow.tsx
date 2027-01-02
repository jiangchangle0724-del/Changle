/**
 * 结清's picture (graph.ts lays it out): who pays whom, each amount on the curve from the face that
 * pays to the face that is paid.
 *
 * 推过去 (2026-12-21): an amount is a thing in hand. Pushed along its curve to whoever it is for, it is
 * marked as paid, the way money is pushed across a table; let go early, it slides back. A tap on it
 * opens the transfer, as its line in the list does. The list under the picture says and does the same
 * (its rings, its rows), so the picture isn't read out and nothing needs the push.
 *
 * Whoever has paid stays where they were (Steve, 2026-12-22): their line faint, the amount with a check on it, and a
 * tap on that opens it, to take back one marked by mistake. The faces come from the ledger's table (fly.ts).
 */
import { Hand } from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from "react";
import type { Lang } from "../i18n";
import { reduced } from "../lib/motion";
import { haptic } from "../lib/sound";
import { headOf, oneWith, type Ledger, type Settlement, type Step } from "./core";
import { flying, land } from "./fly";
import { money } from "./format";
import { axis, FLICK, rubber, SLOP, trail } from "./gesture";
import { CHECK, cutTo, drawable, GRAPH, graphOf, nameUnder, textWide } from "./graph";
export { mineFirst, pictured } from "./graph";
import { dueNow } from "./interest";
import { movedOf, nameFor, oneName } from "./lines";
import { leave, settle, type Moving } from "./move";
import { markOf, tonesOf } from "./people";
import { change, timings } from "./reveal";
import { say } from "./words";

/** One transfer on the screen: a step of the plan, or one already made that the plan no longer holds. */
export type Line = Step;
export const stepKey = (s: Line) => JSON.stringify([s.from, s.to, s.amount]);

/** The room two names have under one face, and how wide they are there (each "…" as wide as a Chinese character, which it is on a Chinese page). */
const PAIR = 84;
const pairWide = (name: string) => textWide(name) + 5.2 * (name.split("…").length - 1);

// A ledger's page survives tab switches and full-screen sheets. A view link keeps its page element.
const drawn = new WeakSet<object>();

/** Where this phone remembers an amount has been pushed across once: the line that says it can be goes. */
const PUSHED = "changle.split.pushed";
const pushedOnce = () => {
  try {
    return !!localStorage.getItem(PUSHED);
  } catch {
    return true;
  }
};

/** The picture's footprint, from graphOf's viewBox, and its names a size up where it is drawn
 * narrower than it was made. */
export function usePlanLayout(area: RefObject<HTMLDivElement | null>, graph: RefObject<SVGSVGElement | null>, picture: Settlement, way: string | undefined) {
  const hasGraph = drawable(picture.steps.length);
  useLayoutEffect(() => {
    const box = area.current;
    const svg = graph.current;
    if (!box || !svg) return;
    // Even the remaining payees can change after a tick. Keep the drawing's footprint
    // while the new curves fit themselves inside it, including when scrollY is already zero.
    const { width: units, height } = svg.viewBox.baseVal;
    svg.style.aspectRatio = `${units} / ${height}`;
    // (the picture stays first, even where the list then starts under the dock: Steve, 2026-12-20)
    // (its names a size up where it is drawn smaller than it was laid out: a narrow phone, or a box
    // widened for big amounts through one person)
    const fit = () => box.classList.toggle("is-narrow", svg.getBoundingClientRect().width < units);
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
    // (a new way to settle is a new picture: its own footprint, not the old one's, 2026-12-20)
  }, [area, graph, hasGraph, way]);
}

/** A server acknowledgement can replace the ledger while the phone's own payment is leaving.
 * The same ordered transfers still belong to the same animation. */
function samePlan(a: Settlement, b: Settlement) {
  return a === b || (
    a.clear === b.clear && a.steps.length === b.steps.length && a.others.length === b.others.length &&
    a.steps.every((s, i) => s.paid === b.steps[i].paid && stepKey(s) === stepKey(b.steps[i])) &&
    a.others.every((t, i) => t.id === b.others[i].id)
  );
}

/** The rows change immediately. Keep the graph only until the final stroke is gone. An undo
 * cancels that stroke (and its stamp), even if the payment arrived from another phone. */
export function useGraph(current: Settlement, page?: object) {
  const graph = useRef<SVGSVGElement>(null);
  // an amount a finger has just pushed all the way across: it is there already, so it isn't sent again
  const pushed = useRef<string | null>(null);
  const accepted = useRef(current);
  const plan = useMemo(() => samePlan(accepted.current, current) ? accepted.current : current, [current]);
  const last = useRef<Settlement | null>(null);
  const [seal, setSeal] = useState<"open" | "stamp" | "still">(plan.clear ? "still" : "open");
  useLayoutEffect(() => {
    accepted.current = plan;
    const before = last.current;
    last.current = plan;
    const svg = graph.current;
    let exit: Animation | undefined;
    if (svg) {
      const owner = page ?? svg.closest(".split-page") ?? svg;
      const first = !drawn.has(owner);
      drawn.add(owner);
      if (!reduced() && (first || before !== plan)) exit = draw(svg, plan, before, first || flying(), pushed.current);
      putBack(svg);
    }
    pushed.current = null;
    if (!plan.clear) setSeal("open");
    const done = () => {
      if (before && !before.clear && plan.clear && last.current?.clear) setSeal("stamp");
    };
    if (exit) exit.finished.then(done, () => {});
    else done();
  }, [plan, page]);
  return { graph, pushed, picture: plan, square: plan.clear && seal !== "open", stamping: plan.clear && seal === "stamp" };
}

/** Whatever a finger moved on the picture is put back as it is drawn (what it became is the plan's to say now). */
function putBack(svg: SVGSVGElement) {
  svg.classList.remove("is-pushing");
  svg.querySelector(".split-graph-hand")?.remove();
  for (const el of svg.querySelectorAll<SVGElement>("[data-pushed]")) {
    el.removeAttribute("data-pushed");
    el.style.transform = "";
    el.style.opacity = "";
    el.style.strokeDashoffset = "";
    el.classList.remove("is-held", "is-ready");
  }
}

/** How much of a paid one's line is left to see (split.css, .split-graph-edge.is-paid). */
const PAID = 0.4;

/**
 * An amount on its way along its curve, from where it sits into the face it is for, over everything else in the picture:
 * a copy of it as it was a moment ago, still to be paid (its own label is there already, checked, and comes in after).
 */
function fly(svg: SVGSVGElement, edge: SVGPathElement, label: SVGGElement, time: number) {
  const home = middleOf(label);
  const { length, from } = along(edge, home.x);
  const hand = label.cloneNode(true) as SVGGElement;
  hand.classList.remove("is-paid");
  hand.classList.add("split-graph-flight");
  for (const name of ["data-i", "data-paid", "data-push"]) hand.removeAttribute(name);
  hand.querySelector(".split-graph-check")?.remove();
  hand.querySelector(".split-graph-grip")?.remove();
  const pill = hand.querySelector("rect")!;
  pill.setAttribute("x", `${pill.x.baseVal.value + CHECK / 2}`);
  pill.setAttribute("width", `${pill.width.baseVal.value - CHECK}`);
  hand.querySelector("text")?.setAttribute("x", `${home.x}`);
  svg.append(hand);
  const steps = 10;
  const way = Array.from({ length: steps + 1 }, (_, i) => {
    const p = edge.getPointAtLength(from + ((length - from) * i) / steps);
    return { transform: `translate(${p.x - home.x}px, ${p.y - home.y}px) scale(${i === steps ? 0.4 : 1})`, opacity: i === steps ? 0 : 1 };
  });
  const gone = () => hand.remove();
  const flight = change(hand, way, time, "linear");
  if (flight) flight.finished.then(gone, gone);
  else gone();
}

/** Where an amount's pill sits in the picture (its middle). */
const middleOf = (label: SVGGElement) => {
  const r = label.querySelector("rect")!;
  return { x: r.x.baseVal.value + r.width.baseVal.value / 2, y: r.y.baseVal.value + r.height.baseVal.value / 2 };
};

/** A curve measured: how long it is, how far along it `x` is, and how far along any other x is (they all run left to right). */
function along(edge: SVGPathElement, x: number) {
  const length = edge.getTotalLength();
  const n = 48;
  const xs = Array.from({ length: n + 1 }, (_, i) => edge.getPointAtLength((length * i) / n).x);
  const at = (to: number) => {
    if (to <= xs[0]) return to - xs[0];
    if (to >= xs[n]) return length + (to - xs[n]);
    let i = 0;
    while (xs[i + 1] < to) i++;
    return (length * (i + (to - xs[i]) / (xs[i + 1] - xs[i] || 1))) / n;
  };
  return { length, from: at(x), at };
}

function draw(svg: SVGSVGElement, plan: Settlement, before: Settlement | null, first: boolean, pushed: string | null) {
  const { enter, emphasis, out, pop } = timings();
  const nodes = [...svg.querySelectorAll(".split-graph-node")];
  if (first) {
    // (from 账目, the faces come from their seats at the table: then nobody has to appear)
    const came = land(svg, (face) => face.closest(".split-graph-node") ?? face, svg.viewBox.baseVal.width / (svg.getBoundingClientRect().width || 1));
    nodes.sort((a, b) => Number(a.classList.contains("is-payee")) - Number(b.classList.contains("is-payee")));
    nodes.forEach((node, i) => {
      if (came.has(node.getAttribute("data-member") ?? "")) return;
      change(node, [{ opacity: 0, transform: "scale(.85)" }, { opacity: 1, transform: "none" }], enter, out, i * enter / 5, true);
    });
  }
  // With many faces the two waves overlap: at most 300 + 5 × 90 + 400 = 1150ms.
  const start = Math.min(enter + (nodes.length - 1) * enter / 5, enter * 1.5);
  const edges = plan.steps.map((_, i) => svg.querySelector<SVGPathElement>(`.split-graph-flow[data-i="${i}"] > .split-graph-edge`)!);
  // (none for one paid whose arrow would lie under another at the same face)
  const tips = plan.steps.map((_, i) => svg.querySelector(`.split-graph-flow[data-i="${i}"] > .split-graph-tip`));
  const labels = plan.steps.map((_, i) => svg.querySelector<SVGGElement>(`.split-graph-label[data-i="${i}"]`)!);
  // (what was drawn a moment ago, by who pays whom how much: how many of each were still to come, and how many paid)
  const was = { due: new Map<string, number>(), paid: new Map<string, number>() };
  for (const s of before?.steps ?? []) {
    const of = s.paid ? was.paid : was.due;
    of.set(stepKey(s), (of.get(stepKey(s)) ?? 0) + 1);
  }
  const known = new Set(before?.steps.map((s) => s.paid));
  let leaving: Animation | undefined;
  plan.steps.forEach((s, i) => {
    const key = stepKey(s);
    if (s.paid && !first && !known.has(s.paid)) {
      // paid a moment ago: the amount goes along its curve into the face it is for, the line spent behind it (one a
      // finger pushed is there already); then the line is back, faint, and the amount on it with its check
      const there = pushed === key || !was.due.has(key);
      const time = there ? 0 : emphasis;
      const gone = time / (time + emphasis);
      const tip = tips[i];
      if (tip && !there) change(tip, [{ opacity: 1 }, { opacity: 0, offset: gone / 2 }, { opacity: 0, offset: gone }, { opacity: PAID }], time + emphasis, "linear");
      else if (tip) change(tip, [{ opacity: 0 }, { opacity: PAID }], emphasis, out);
      change(edges[i], [...(there ? [] : [{ strokeDashoffset: 0, opacity: 1, offset: 0, easing: out }, { strokeDashoffset: -1, opacity: 1, offset: gone }]), { strokeDashoffset: 1, opacity: PAID, offset: gone, easing: out }, { strokeDashoffset: 0, opacity: PAID, offset: 1 }], time + emphasis, "linear");
      if (!there) fly(svg, edges[i], labels[i], time);
      change(labels[i], [...(there ? [] : [{ opacity: 0, offset: 0 }]), { opacity: 0, transform: "scale(.6)", offset: gone, easing: pop }, { opacity: 1, transform: "none", offset: 1 }], time + emphasis, "linear");
      const ring = nodes.find((n) => n.getAttribute("data-member") === s.to)?.querySelector(".split-graph-pulse");
      if (ring) leaving = change(ring, [
        { opacity: 0, transform: "scale(1)" },
        { opacity: 0.85, transform: "scale(1.08)" },
        { opacity: 0, transform: "scale(1.5)" },
      ], emphasis, out, time * 0.7);
    } else if (s.paid ? first : first || was.paid.has(key)) {
      const delay = first ? start + Math.min(i, 5) * enter * 0.45 : 0;
      const arrival = delay + emphasis - enter;
      change(edges[i], [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], emphasis, out, delay, first);
      if (tips[i]) change(tips[i], [{ opacity: 0 }, { opacity: s.paid ? PAID : 1 }], enter, out, arrival, first);
      change(labels[i], [{ opacity: 0, transform: "scale(.6)" }, { opacity: 1, transform: "none" }], enter, pop, arrival, first);
    }
  });
  return leaving;
}

/** A finger's hold on an amount: distances are pixels along its curve from where it sits, toward whoever is paid. */
type Held = {
  id: number;
  key: string;
  label: SVGGElement;
  /** the amount as it travels: a copy over everything else in the picture, so no other amount covers it */
  hand: SVGGElement | null;
  edge: SVGPathElement;
  node: SVGGElement | null;
  home: { x: number; y: number };
  curve: ReturnType<typeof along>;
  /** how many of the picture's units there are to a pixel */
  unit: number;
  /** how far it is to the face it is for */
  far: number;
  x: number;
  y: number;
  way: "x" | null;
  at: number;
  ready: boolean;
  path: ReturnType<typeof trail>;
};
/** Let go this much of the way there, it goes the rest by itself; thrown, from anywhere past the first few pixels. */
const ENOUGH = 0.55;
const THROWN_PX = 12;

/** The amount nearest a finger, of those near enough to be meant (they can sit close together). */
const amountAt = (svg: SVGSVGElement, which: string, e: { clientX: number; clientY: number }) =>
  [...svg.querySelectorAll<SVGGElement>(which)]
    .map((label) => {
      const r = label.querySelector("rect")!.getBoundingClientRect();
      return { label, dx: Math.max(0, r.left - e.clientX, e.clientX - r.right), dy: Math.abs(e.clientY - (r.top + r.height / 2)) };
    })
    .filter((l) => l.dx <= 10 && l.dy <= 24)
    .sort((a, b) => a.dy - b.dy || a.dx - b.dx)[0]?.label;

/**
 * The push (推过去). `done` marks the transfer and says whether it could; `tap` opens it. Up and down
 * is still the page's to scroll.
 */
function usePush(graph: RefObject<SVGSVGElement | null>, live: boolean, pushed: RefObject<string | null>, done: (key: string) => boolean, tap: (key: string, paid?: string) => void) {
  const on = useRef({ done, tap });
  on.current = { done, tap };
  const held = useRef<Held | null>(null);
  const moving = useRef<Moving | null>(null);
  useEffect(() => {
    const svg = graph.current;
    if (!svg || !live) return;
    const place = (h: Held, at: number) => {
      h.at = at;
      // (past either end it gives a little, as far as a finger can pull it)
      const shown = at > h.far ? h.far + rubber(at - h.far, 24) : at < 0 ? rubber(at, 24) : at;
      const p = h.edge.getPointAtLength(Math.max(0, Math.min(h.curve.length, h.curve.from + shown * h.unit)));
      const off = shown > h.far ? (shown - h.far) * h.unit : 0;
      // (said each time: the picture may have been drawn again under the finger)
      for (const el of [h.label, h.edge, h.node]) el?.setAttribute("data-pushed", "");
      h.label.style.opacity = "0";
      if (!h.hand?.isConnected) {
        h.hand = h.label.cloneNode(true) as SVGGElement;
        h.hand.removeAttribute("data-push");
        h.hand.removeAttribute("data-pushed");
        h.hand.classList.add("split-graph-hand", "is-held");
        h.hand.style.opacity = "";
        svg.append(h.hand);
      }
      h.hand.style.transform = `translate(${p.x - h.home.x + off}px, ${p.y - h.home.y}px)`;
      const part = Math.max(0, Math.min(1, at / h.far));
      // the line behind it is spent as it goes; the face it is for leans in, and lights when letting go is enough
      h.edge.style.strokeDashoffset = `${-part}`;
      if (h.node) h.node.style.transform = `scale(${1 + part * 0.18})`;
      const ready = part >= ENOUGH;
      if (ready !== h.ready) {
        h.ready = ready;
        h.node?.classList.toggle("is-ready", ready);
        haptic(ready ? 10 : 6);
      }
    };
    const back = (h: Held, speed: number) => {
      moving.current = settle(h.at, speed, (at) => place(h, at), () => {
        moving.current = null;
        held.current = null;
        putBack(svg);
      });
    };
    const over = (h: Held, speed: number) => {
      moving.current = leave(h.at, h.far, speed, (at) => place(h, at), () => {
        moving.current = null;
        held.current = null;
        haptic(16);
        // (into their face: it goes with the picture as it is drawn again, or straight away with less motion)
        h.hand?.remove();
        pushed.current = h.key;
        if (on.current.done(h.key)) {
          try {
            localStorage.setItem(PUSHED, "1");
          } catch {
            // a phone that keeps nothing goes on being told
          }
        } else {
          pushed.current = null;
          back(h, 0);
        }
      });
    };
    const down = (e: PointerEvent) => {
      if (!e.isPrimary || e.button !== 0 || held.current) return;
      // (on a face: that one's own, whatever amount is close by)
      if ((e.target as Element).closest(".split-graph-node")) return;
      const unit = svg.viewBox.baseVal.width / svg.getBoundingClientRect().width;
      const near = amountAt(svg, "[data-push], [data-paid]", e);
      if (!near) return;
      // (paid already: there is nothing to push, only what it was to look at, and to take back)
      if (near.dataset.paid) return touch(e, near.dataset.paid);
      const key = near.dataset.push!;
      const flow = [...svg.querySelectorAll<SVGGElement>(".split-graph-flow")].find((f) => f.dataset.step === key);
      const edge = flow?.querySelector<SVGPathElement>(".split-graph-edge");
      if (!flow || !edge) return;
      const home = middleOf(near);
      const curve = along(edge, home.x);
      const node = svg.querySelector<SVGGElement>(`.split-graph-node[data-member="${CSS.escape(flow.dataset.to ?? "")}"]`);
      held.current = { id: e.pointerId, key, label: near, hand: null, edge, node, home, curve, unit, far: Math.max(1, (curve.length - curve.from) / unit), x: e.clientX, y: e.clientY, way: null, at: 0, ready: false, path: trail() };
      held.current.path.add(e.timeStamp, e.clientX, e.clientY);
      near.classList.add("is-held");
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", up);
      window.addEventListener("pointercancel", up);
    };
    /** A finger down on a paid one: lifted where it came down, it opens it. */
    const touch = (e: PointerEvent, paid: string) => {
      const lift = (u: PointerEvent) => {
        if (u.pointerId !== e.pointerId) return;
        window.removeEventListener("pointerup", lift);
        window.removeEventListener("pointercancel", lift);
        if (u.type === "pointerup" && Math.hypot(u.clientX - e.clientX, u.clientY - e.clientY) < SLOP) on.current.tap("", paid);
      };
      window.addEventListener("pointerup", lift);
      window.addEventListener("pointercancel", lift);
    };
    const move = (e: PointerEvent) => {
      const h = held.current;
      if (!h || e.pointerId !== h.id) return;
      h.path.add(e.timeStamp, e.clientX, e.clientY);
      if (!h.way) {
        const way = axis(e.clientX - h.x, e.clientY - h.y);
        if (way === "y") return drop();
        if (!way) return;
        h.way = "x";
        // (the few pixels that told across from a tap aren't counted: nothing jumps, and a quick throw loses nothing)
        h.x += Math.sign(e.clientX - h.x) * SLOP;
        svg.classList.add("is-pushing");
      }
      place(h, (h.curve.at(h.home.x + (e.clientX - h.x) * h.unit) - h.curve.from) / h.unit);
    };
    const unhook = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
    const drop = () => {
      held.current?.label.classList.remove("is-held");
      held.current = null;
      unhook();
    };
    const up = (e: PointerEvent) => {
      const h = held.current;
      if (!h || e.pointerId !== h.id) return;
      unhook();
      if (!h.way) {
        drop();
        // (a finger that stayed where it came down: a tap)
        if (e.type === "pointerup") on.current.tap(h.key);
        return;
      }
      const speed = e.type === "pointerup" ? h.path.speed(e.timeStamp).x : 0;
      if (e.type === "pointerup" && h.label.isConnected && (h.at >= h.far * ENOUGH ? speed > -FLICK : speed >= FLICK && h.at > THROWN_PX)) over(h, Math.max(0, speed));
      else back(h, speed);
    };
    // (the page holds still under a finger going across: a browser that took the throw as its own would swallow the next tap)
    const hold = (e: TouchEvent) => {
      if (held.current?.way && e.cancelable) e.preventDefault();
    };
    svg.addEventListener("pointerdown", down);
    svg.addEventListener("touchmove", hold, { passive: false });
    return () => {
      svg.removeEventListener("pointerdown", down);
      svg.removeEventListener("touchmove", hold);
      unhook();
      moving.current?.stop();
      moving.current = null;
      held.current = null;
      putBack(svg);
    };
  }, [graph, live, pushed]);
}

/** The picture, and under it, until an amount has been pushed once, that one can be. */
export function SettleGraph({
  graph,
  pushed,
  ledger,
  plan,
  me,
  lang,
  now,
  live,
  onPush,
  onTap,
  onPerson,
}: {
  graph: RefObject<SVGSVGElement | null>;
  pushed: RefObject<string | null>;
  ledger: Ledger;
  plan: Settlement;
  me: string | undefined;
  lang: Lang;
  /** the time, for what is late: its amount has its interest in it */
  now: number;
  /** may a transfer be marked from here (not on a locked ledger, nor through a 查看链接) */
  live: boolean;
  /** an amount pushed all the way: marks it, and says whether it could */
  onPush: (s: Line) => boolean;
  /** an amount tapped; a paid one, by the transfer that paid it (the last of them, where one line stands for several) */
  onTap: (s: Line) => void;
  /** a face tapped: whoever it is, or those who are one (Steve, 2027-01-02: 点了自己的名字后能看到自己都 involve 了哪些账单) */
  onPerson: (id: string) => void;
}) {
  const amounts = plan.steps.map((s) => money(dueNow(ledger, s, now), ledger.currency, lang));
  /** where you are in it: at your own face, or at that of whoever pays for you */
  const you = me === undefined ? undefined : headOf(ledger, me);
  // (two who are one: both names, each cut on its own where the two are too long for the place)
  const called = (id: string) => {
    if (oneWith(ledger, id).length < 2) return nameUnder(nameFor(ledger, id, me, lang));
    const both = (most?: number) => oneName(ledger, id, me, lang, false, most === undefined ? undefined : (name) => cutTo(name, most));
    return [both(), both(6)].find((name) => pairWide(name) <= PAIR) ?? both(5);
  };
  const wide = (id: string) => (oneWith(ledger, id).length < 2 ? textWide : pairWide)(called(id));
  // (an amount's pill as wide as its figures, in the picture's small bold type)
  const g = graphOf(
    plan,
    ledger.members.map((m) => m.id),
    // (a paid one has its check before it)
    (i) => 18 + [...amounts[i]].length * 7.2 + (plan.steps[i].paid ? CHECK : 0),
    you,
    wide,
  );
  const byKey = (key: string) => plan.steps.find((s) => !s.paid && stepKey(s) === key);
  // (said until it has been done once; read again as everyone is square, when the picture is all done and nothing under it moves for it)
  const [taught, setTaught] = useState(pushedOnce);
  useEffect(() => {
    if (plan.clear) setTaught(pushedOnce());
  }, [plan.clear]);
  usePush(graph, live && !!g, pushed, (key) => {
    const s = byKey(key);
    return !!s && onPush(s);
  }, (key, paid) => {
    const s = paid ? plan.steps.find((x) => x.paid === paid) : byKey(key);
    if (s) onTap(s);
  });
  if (!g) return null;
  const tones = tonesOf(ledger.members);
  const mark = (id: string) => markOf(ledger.members.find((m) => m.id === id)?.name ?? "");
  /** what a finger gets of a face: it, its name, and a little round them */
  const gripOf = (n: (typeof g.nodes)[number]) => {
    const r = n.r + 6, half = Math.max(r, wide(n.id) / 2), beside = wide(n.id) + n.r * 2 + 14;
    // (never past the picture's own edge)
    const from = Math.max(0, n.name === "under" ? n.x - half : n.name === "before" ? n.x + r - beside : n.x - r);
    const to = Math.min(g.width, n.name === "under" ? n.x + half : n.name === "before" ? n.x + r : n.x - r + beside);
    return n.name === "under" ? { x: from, y: n.y - r, width: to - from, height: r * 2 + 14 } : { x: from, y: n.y - n.r - 4, width: to - from, height: n.r * 2 + 8 };
  };
  // (until one has been pushed, the first of them leans the way it can go)
  const teach = live && !taught ? plan.steps.findIndex((s) => !s.paid) : -1;
  // (one paid and one still to come between the same two can be the very same amount)
  const keyOf = (i: number) => `${stepKey(plan.steps[i])}${plan.steps.slice(0, i).filter((s) => stepKey(s) === stepKey(plan.steps[i])).length}`;
  // (what is still to come is drawn over what has been paid: where their arrows meet at a face, the live one is the one seen)
  const edges = [...g.edges].sort((a, b) => Number(b.paid) - Number(a.paid));
  // (and of those paid that meet at one face, one arrow is drawn: faint ones on each other would come out bright)
  const under = (i: number) => edges[i].paid && edges.slice(i + 1).some((e) => e.tip.x === edges[i].tip.x && e.tip.y === edges[i].tip.y);
  return (
    <>
      <svg
        ref={graph}
        className={`split-graph${live ? " is-live" : ""}`}
        viewBox={`0 0 ${g.width} ${g.height}`}
        aria-hidden="true"
        onClick={(e) => {
          const face = (e.target as Element).closest<SVGGElement>(".split-graph-node")?.dataset.member;
          if (face) return onPerson(face);
          // (one that can be pushed takes its own taps: usePush)
          const amount = live ? undefined : amountAt(e.currentTarget, ".split-graph-label", e);
          if (amount) onTap(plan.steps[Number(amount.dataset.i)]);
        }}
      >
        {/* each one's curve, its arrowhead and its amount in the colour of the face it leaves (2026-12-20),
            so a line can be followed by its colour where several cross */}
        {edges.map((e, i) => (
          <g key={keyOf(e.step)} className={`split-graph-flow is-tone-${tones[plan.steps[e.step].from]}`} data-i={e.step} data-step={e.paid ? undefined : stepKey(plan.steps[e.step])} data-to={plan.steps[e.step].to}>
            <path d={e.path} pathLength={1} className={`split-graph-edge${e.paid ? " is-paid" : ""}`} />
            {/* A marker-end would show at the far end even before the stroke reaches it. */}
            {!under(i) && <path d={`M ${e.tip.x} ${e.tip.y} l -14 -7 v 14 z`} className={`split-graph-tip${e.paid ? " is-paid" : ""}`} />}
          </g>
        ))}
        {g.nodes.map((n) => (
          <g key={`${n.side}${n.id}`} className={`split-graph-node${n.side === "to" ? " is-payee" : ""}`} data-member={n.id}>
            <rect className="split-graph-grip" {...gripOf(n)} />
            {n.side === "to" && <circle cx={n.x} cy={n.y} r={n.r} className="split-graph-pulse" />}
            {(() => {
              const [first, ...rest] = oneWith(ledger, n.id);
              const small = n.r < GRAPH.r ? " is-small" : "";
              if (!rest.length)
                return (
                  <>
                    <circle cx={n.x} cy={n.y} r={n.r} className={`split-graph-dot is-tone-${tones[n.id]}`} data-face={n.id} />
                    <text x={n.x} y={n.y} className={`split-graph-mark${small}`}>
                      {mark(n.id)}
                    </text>
                  </>
                );
              // (代付: those who are one, a coin in the colours of both, whoever pays on the left; more than two, how many more)
              const half = (way: 0 | 1) => `M ${n.x} ${n.y - n.r} A ${n.r} ${n.r} 0 0 ${way} ${n.x} ${n.y + n.r} Z`;
              return (
                <>
                  <g className={`split-graph-dot is-one is-tone-${tones[first]}`} data-face={n.id}>
                    <path d={half(0)} className={`is-tone-${tones[first]}`} />
                    <path d={half(1)} className={rest.length === 1 ? `is-tone-${tones[rest[0]]}` : "is-more"} />
                    <path d={`M ${n.x} ${n.y - n.r} V ${n.y + n.r}`} className="is-seam" />
                  </g>
                  <text x={n.x - n.r * 0.46} y={n.y} className={`split-graph-mark is-half${small}`}>
                    {mark(first)}
                  </text>
                  <text x={n.x + n.r * 0.46} y={n.y} className={`split-graph-mark is-half${small}${rest.length > 1 ? " is-more" : ""}`}>
                    {rest.length === 1 ? mark(rest[0]) : `+${rest.length}`}
                  </text>
                </>
              );
            })()}
            {/* (under the face, or in a crowd beside it) */}
            <text
              // (two names under a face at the edge: moved in by as much as they would stick out)
              x={n.name === "before" ? n.x - n.r - 6 : n.name === "after" ? n.x + n.r + 6 : Math.min(Math.max(n.x, wide(n.id) / 2), g.width - wide(n.id) / 2)}
              y={n.y + (n.name === "under" ? n.r + 12 : 0)}
              className={`split-graph-name${n.name === "under" ? "" : ` is-${n.name}`}${n.name !== "under" && n.id === you ? " is-me" : ""}`}
            >
              {called(n.id)}
            </text>
          </g>
        ))}
        {edges.map((e) => {
          const s = plan.steps[e.step];
          const start = e.label.x - e.label.w / 2;
          return (
            <g key={keyOf(e.step)} className={`split-graph-label is-tone-${tones[s.from]}${e.paid ? " is-paid" : ""}${e.step === teach ? " is-leaning" : ""}`} data-i={e.step} data-push={live && !e.paid ? stepKey(s) : undefined} data-paid={live ? s.paid : undefined}>
              <rect x={start} y={e.label.y - GRAPH.labelH / 2} width={e.label.w} height={GRAPH.labelH} rx={GRAPH.labelH / 2} />
              {/* (paid: a check; gone to another ledger to be settled there: an arrow that turns off) */}
              {e.paid && (movedOf(ledger, s.paid) ? <path className="split-graph-check is-moved" d={`M ${start + 10} ${e.label.y + 4.5} v -2.5 a 3 3 0 0 1 3 -3 h 6.5 m -3 -3 l 3 3 l -3 3`} /> : <path className="split-graph-check" d={`M ${start + 10} ${e.label.y} l 3.5 3.5 l 6 -7`} />)}
              <text x={e.label.x + (e.paid ? CHECK / 2 : 0)} y={e.label.y}>
                {amounts[e.step]}
              </text>
              {/* (what a thumb gets is bigger than what it sees) */}
              {live && <rect className="split-graph-grip" x={start - 8} y={e.label.y - GRAPH.grip / 2} width={e.label.w + 16} height={GRAPH.grip} />}
            </g>
          );
        })}
      </svg>
      {/* (where nothing can be marked, by a 查看链接 or locked, it is there to be read: what a tap tells) */}
      {(teach >= 0 || !live) && (
        <p className="split-graph-hint" aria-hidden={live ? undefined : "true"}>
          <Hand aria-hidden="true" />
          {say(lang, live ? "pushHint" : "graphHint")}
        </p>
      )}
    </>
  );
}
