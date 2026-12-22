/**
 * 结清's picture (graph.ts lays it out): who pays whom, each amount on the curve from the face that
 * pays to the face that is paid.
 *
 * 推过去 (2026-12-21): an amount is a thing in hand. Pushed along its curve to whoever it is for, it is
 * marked as paid, the way money is pushed across a table; let go early, it slides back. A tap on it
 * opens the transfer, as its line in the list does. The list under the picture says and does the same
 * (its rings, its rows), so the picture isn't read out and nothing needs the push.
 *
 * Paid paths stay put, fully gone, ready for undo. The faces come from the ledger's table (fly.ts).
 */
import { Hand } from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from "react";
import type { Lang } from "../i18n";
import { reduced } from "../lib/motion";
import { haptic } from "../lib/sound";
import type { Ledger, Settlement } from "./core";
import { flying, land } from "./fly";
import { money } from "./format";
import { axis, FLICK, rubber, SLOP, trail } from "./gesture";
import { drawable, GRAPH, graphOf, nameUnder } from "./graph";
import { nameFor } from "./lines";
import { leave, settle, type Moving } from "./move";
import { Face } from "./parts";
import { markOf, tonesOf } from "./people";
import { change, timings } from "./reveal";
import { say } from "./words";

/** One transfer on the screen: a step of the plan, or one already made that the plan no longer holds. */
export type Line = { from: string; to: string; amount: number; paid?: string };
export const stepKey = (s: Line) => JSON.stringify([s.from, s.to, s.amount]);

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

/** Your own transfers first (what you pay, then what comes to you), the others' after them, each lot in the plan's order. */
export function mineFirst(plan: Settlement, me: string | undefined): Settlement {
  if (!me || plan.steps.length < 2) return plan;
  const rank = (s: Line) => (s.from === me ? 0 : s.to === me ? 1 : 2);
  const steps = [...plan.steps].sort((a, b) => rank(a) - rank(b));
  return steps.every((s, i) => s === plan.steps[i]) ? plan : { ...plan, steps };
}

/** The plan as it is drawn: all of it while a picture can hold it, or else only your own part. */
export function pictured(plan: Settlement, me: string | undefined): Settlement {
  if (plan.steps.length <= GRAPH.most || !me) return plan;
  const steps = plan.steps.filter((s) => s.from === me || s.to === me);
  return { ...plan, steps };
}

/** The picture's footprint, from graphOf's viewBox, and its names a size up where it is drawn
 * narrower than it was made. */
export function usePlanLayout(area: RefObject<HTMLDivElement | null>, graph: RefObject<SVGSVGElement | null>, picture: Settlement, square: boolean, way: string | undefined) {
  const hasGraph = !square && drawable(picture.steps.length);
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

/** After an expense edit settlement() can replan and move a payment straight into others.
 * In that case draw its exit on the old curves. An older payment can have the very same amount
 * and endpoints, so only a new transfer id counts. Never change the plan used by the rows. */
function paymentFrame(plan: Settlement, before: Settlement | null) {
  if (!before || !plan.others.length || !drawable(before.steps.length)) return plan;
  const known = new Set(before.others.map((t) => t.id));
  const paid = new Map(plan.others.filter((t) => !known.has(t.id)).map((t) => [stepKey(t), t.id]));
  if (!paid.size || !before.steps.some((s) => !s.paid && paid.has(stepKey(s)))) return plan;
  const steps = before.steps.map((s) => paid.has(stepKey(s)) ? { ...s, paid: paid.get(stepKey(s)) } : s);
  return { ...plan, steps };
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
  const [exited, setExited] = useState<Settlement | null>(null);
  const picture = useMemo(() => plan === exited ? plan : paymentFrame(plan, last.current), [plan, exited]);
  useLayoutEffect(() => {
    accepted.current = plan;
    const before = last.current;
    last.current = picture;
    const svg = graph.current;
    let exit: Animation | undefined;
    if (svg) {
      const owner = page ?? svg.closest(".split-page") ?? svg;
      const first = !drawn.has(owner);
      drawn.add(owner);
      if (!reduced() && (first || before !== picture)) exit = draw(svg, picture, before, first || flying(), pushed.current);
      putBack(svg);
    }
    pushed.current = null;
    if (!plan.clear) setSeal("open");
    const done = () => {
      if (picture !== plan && last.current === picture) setExited(plan);
      if (before && !before.clear && plan.clear && last.current?.clear) setSeal("stamp");
    };
    if (exit) exit.finished.then(done, () => {});
    else done();
  }, [plan, picture, page]);
  return { graph, pushed, picture, square: plan.clear && seal !== "open", stamping: plan.clear && seal === "stamp" };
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

/** An amount's way along its curve to whoever is paid, as keyframes for its label: from where it sits, into their face. */
function across(edge: SVGPathElement, label: SVGGElement): Keyframe[] {
  const home = middleOf(label);
  const { length, from } = along(edge, home.x);
  const steps = 10;
  return Array.from({ length: steps + 1 }, (_, i) => {
    const p = edge.getPointAtLength(from + ((length - from) * i) / steps);
    return { transform: `translate(${p.x - home.x}px, ${p.y - home.y}px) scale(${i === steps ? 0.4 : 1})`, opacity: i === steps ? 0 : 1 };
  });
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
  const { enter, exit, emphasis, out, pop } = timings();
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
  const edges = svg.querySelectorAll<SVGPathElement>(".split-graph-edge");
  const tips = svg.querySelectorAll(".split-graph-tip");
  const labels = svg.querySelectorAll<SVGGElement>(".split-graph-label");
  const previous = new Map(before?.steps.map((s) => [stepKey(s), !!s.paid]));
  if (before?.others.length) {
    const kept = new Set(plan.others.map((t) => t.id));
    for (const t of before.others) if (!kept.has(t.id)) previous.set(stepKey(t), true);
  }
  let leaving: Animation | undefined;
  plan.steps.forEach((s, i) => {
    const wasPaid = previous.get(stepKey(s));
    if (s.paid && wasPaid === false) {
      // the amount goes along its curve into the face it is for, the line drawn in after it; one a
      // finger pushed is there already
      const there = pushed === stepKey(s);
      const time = there ? 0 : emphasis;
      if (!there) {
        change(labels[i], across(edges[i], labels[i]), time, out);
        change(edges[i], [{ strokeDashoffset: 0 }, { strokeDashoffset: -1 }], time, out);
        change(tips[i], [{ opacity: 1 }, { opacity: 0 }], exit, out);
      }
      const ring = nodes.find((n) => n.getAttribute("data-member") === s.to)?.querySelector(".split-graph-pulse");
      if (ring) leaving = change(ring, [
        { opacity: 0, transform: "scale(1)" },
        { opacity: 0.85, transform: "scale(1.08)" },
        { opacity: 0, transform: "scale(1.5)" },
      ], emphasis, out, time * 0.7);
    } else if (!s.paid && (first || wasPaid)) {
      const delay = first ? start + Math.min(i, 5) * enter * 0.45 : 0;
      const arrival = delay + emphasis - enter;
      change(edges[i], [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], emphasis, out, delay, first);
      change(tips[i], [{ opacity: 0 }, { opacity: 1 }], enter, out, arrival, first);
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

/**
 * The push (推过去). `done` marks the transfer and says whether it could; `tap` opens it. Up and down
 * is still the page's to scroll.
 */
function usePush(graph: RefObject<SVGSVGElement | null>, live: boolean, pushed: RefObject<string | null>, done: (key: string) => boolean, tap: (key: string) => void) {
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
      const unit = svg.viewBox.baseVal.width / svg.getBoundingClientRect().width;
      // the amount nearest the finger, of those near enough to be meant (they can sit close together)
      const near = [...svg.querySelectorAll<SVGGElement>("[data-push]")]
        .map((label) => {
          const r = label.querySelector("rect")!.getBoundingClientRect();
          return { label, dx: Math.max(0, r.left - e.clientX, e.clientX - r.right), dy: Math.abs(e.clientY - (r.top + r.height / 2)) };
        })
        .filter((l) => l.dx <= 10 && l.dy <= 24)
        .sort((a, b) => a.dy - b.dy || a.dx - b.dx)[0]?.label;
      if (!near) return;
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
  live,
  part,
  onPush,
  onTap,
}: {
  graph: RefObject<SVGSVGElement | null>;
  pushed: RefObject<string | null>;
  ledger: Ledger;
  plan: Settlement;
  me: string | undefined;
  lang: Lang;
  /** may a transfer be marked from here (not on a locked ledger, nor through a 查看链接) */
  live: boolean;
  /** only your own part of a plan too long to draw: said under it */
  part: boolean;
  /** an amount pushed all the way: marks it, and says whether it could */
  onPush: (s: Line) => boolean;
  onTap: (s: Line) => void;
}) {
  const amounts = plan.steps.map((s) => money(s.amount, ledger.currency, lang));
  // (an amount's pill as wide as its figures, in the picture's small bold type)
  const g = graphOf(
    plan,
    ledger.members.map((m) => m.id),
    (i) => 18 + [...amounts[i]].length * 7.2,
  );
  const byKey = (key: string) => plan.steps.find((s) => !s.paid && stepKey(s) === key);
  const [taught] = useState(pushedOnce);
  usePush(graph, live && !!g, pushed, (key) => {
    const s = byKey(key);
    return !!s && onPush(s);
  }, (key) => {
    const s = byKey(key);
    if (s) onTap(s);
  });
  if (!g) return null;
  const tones = tonesOf(ledger.members);
  const member = (id: string) => ledger.members.find((m) => m.id === id);
  // (until one has been pushed, the first of them leans the way it can go)
  const teach = live && !taught ? plan.steps.findIndex((s) => !s.paid) : -1;
  return (
    <>
      <svg ref={graph} className={`split-graph${live ? " is-live" : ""}`} viewBox={`0 0 ${g.width} ${g.height}`} aria-hidden="true">
        {/* each one's curve, its arrowhead and its amount in the colour of the face it leaves (2026-12-20),
            so a line can be followed by its colour where several cross */}
        {g.edges.map((e) => (
          <g key={stepKey(plan.steps[e.step])} className={`split-graph-flow is-tone-${tones[plan.steps[e.step].from]}`} data-step={stepKey(plan.steps[e.step])} data-to={plan.steps[e.step].to}>
            <path d={e.path} pathLength={1} className={`split-graph-edge${e.paid ? " is-paid" : ""}`} />
            {/* A marker-end would show at the far end even before the stroke reaches it. */}
            <path d={`M ${e.to.x - GRAPH.r - 4} ${e.to.y} l -14 -7 v 14 z`} className={`split-graph-tip${e.paid ? " is-paid" : ""}`} />
          </g>
        ))}
        {g.nodes.map((n) => (
          <g key={`${n.side}${n.id}`} className={`split-graph-node${n.side === "to" ? " is-payee" : ""}`} data-member={n.id}>
            {n.side === "to" && <circle cx={n.x} cy={n.y} r={GRAPH.r} className="split-graph-pulse" />}
            <circle cx={n.x} cy={n.y} r={GRAPH.r} className={`split-graph-dot is-tone-${tones[n.id]}`} data-face={n.id} />
            <text x={n.x} y={n.y} className="split-graph-mark">
              {markOf(member(n.id)?.name ?? "")}
            </text>
            <text x={n.x} y={n.y + GRAPH.r + 12} className="split-graph-name">
              {nameUnder(nameFor(ledger, n.id, me, lang))}
            </text>
          </g>
        ))}
        {g.edges.map((e) => {
          const s = plan.steps[e.step];
          return (
            <g key={stepKey(s)} className={`split-graph-label is-tone-${tones[s.from]}${e.paid ? " is-paid" : ""}${e.step === teach ? " is-leaning" : ""}`} data-push={live && !e.paid ? stepKey(s) : undefined}>
              <rect x={e.label.x - e.label.w / 2} y={e.label.y - GRAPH.labelH / 2} width={e.label.w} height={GRAPH.labelH} rx={GRAPH.labelH / 2} />
              <text x={e.label.x} y={e.label.y}>
                {amounts[e.step]}
              </text>
              {/* (what a thumb gets is bigger than what it sees) */}
              {live && !e.paid && <rect className="split-graph-grip" x={e.label.x - e.label.w / 2 - 8} y={e.label.y - GRAPH.grip / 2} width={e.label.w + 16} height={GRAPH.grip} />}
            </g>
          );
        })}
      </svg>
      {teach >= 0 && (
        <p className="split-graph-hint">
          <Hand aria-hidden="true" />
          {say(lang, "pushHint")}
        </p>
      )}
      {part && <p className="split-graph-hint">{say(lang, "graphMine")}</p>}
    </>
  );
}

/**
 * A transfer, opened: the face that pays, the face that is paid, and the line from one to the other,
 * drawn in as the sheet comes up, as it is on 结清's picture and on the ones sent. Never read out: the
 * sheet's title says who they are.
 */
export function FromTo({ ledger, line }: { ledger: Ledger; line: Line }) {
  const tones = tonesOf(ledger.members);
  const nameOf = (id: string) => ledger.members.find((m) => m.id === id)?.name ?? "";
  return (
    <div className="split-from-to" aria-hidden="true">
      <Face name={nameOf(line.from)} ledger={ledger} id={line.from} />
      <svg viewBox="0 0 96 24">
        <g className={`is-tone-${tones[line.from] ?? 0}`}>
          <path d="M2 12H48" pathLength={1} />
        </g>
        <g className={`is-tone-${tones[line.to] ?? 0}`}>
          <path d="M48 12H84" pathLength={1} />
          <path className="is-tip" d="M81 3 95 12 81 21Z" />
        </g>
      </svg>
      <Face name={nameOf(line.to)} ledger={ledger} id={line.to} />
    </div>
  );
}
