import { Flower2, MessageSquareText, SendHorizontal } from "lucide-react";
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { SAYS } from "../../data/dramaKit";
import { gsap, reduced } from "../../lib/anim";
import { haptic, sfx } from "../../lib/sfx";
import { SeatFace } from "../../online/People";
import { useRoom, useRoomEvent } from "../../online/RoomContext";
import { DANMU } from "../../shared/dj/danmu";
import { SAY_FRESH, SAY_GAP, TOSS_GAP } from "../../shared/dramaTimes";
import type { DramaView } from "../../shared/protocol";
import { useStore } from "../../store";
import { Sheet } from "../../ui/Sheet";
import type { Actor } from "./parts";
import { PETAL, ROSE, SPLAT, TOMATO } from "./props";
import { dramaSfx } from "./sound";
import "./act.css";

/*
 * 台下送花、扔番茄、飘弹幕 (Steve on Dec 2: "我要这是你见过最惊艳的"). While a scene plays, and at its
 * bows, anyone watching throws a rose or a tomato from their phone at one of the actors, and it
 * flies at them on the stage: on the big screen, and on every phone's little stage. A rose bursts
 * into petals and falls at the actor's feet, where the act's roses pile up; a tomato splats on
 * them and drips, and they flinch. A line (a ready one, or a few words of one's own) flies across
 * the top of the stage with its sender's face. The room counts each actor's roses and tomatoes,
 * this act and all night, for the curtain call.
 */

export type Kind = "rose" | "tomato";
type Counts = Record<string, [number, number]>;

/** A rose or a tomato, drawn, for a button or a count. */
export function TossArt({ kind }: { kind: Kind }) {
  return <span className="dm-toss-art" aria-hidden="true" dangerouslySetInnerHTML={{ __html: kind === "rose" ? ROSE : TOMATO }} />;
}

/**
 * Each actor's roses and tomatoes this act, kept up as they fly: a throw's event carries the
 * actor's count then, and the view the count at its last change. Within an act a count only
 * grows, so the larger of the two is the newer.
 */
export function useCheer(v: DramaView): Counts {
  const act = `${v.round}|${v.cast.map((c) => c.pid).join(",")}`;
  const [seen, setSeen] = useState<{ act: string; c: Counts }>({ act, c: {} });
  const now = useRef({ act, cast: v.cast });
  now.current = { act, cast: v.cast };
  useRoomEvent((e) => {
    if (e.k !== "fx" || e.fx !== "toss" || !e.data) return;
    const [, i, roses = 0, tomatoes = 0] = e.data;
    const { act: a, cast } = now.current;
    const pid = cast[i]?.pid;
    if (!pid) return;
    setSeen((s) => {
      const c = s.act === a ? { ...s.c } : {};
      const old = c[pid] ?? [0, 0];
      c[pid] = [Math.max(old[0], roses), Math.max(old[1], tomatoes)];
      return { act: a, c };
    });
  });
  const out: Counts = {};
  for (const { pid } of v.cast) {
    const b = v.cheer?.[pid] ?? [0, 0];
    const l = (seen.act === act && seen.c[pid]) || [0, 0];
    out[pid] = [Math.max(b[0], l[0]), Math.max(b[1], l[1])];
  }
  return out;
}

/* ------------------------------------------------------------------ on the stage */

/** How big a prop flies, against the height of the actor it's thrown at. */
const SIZE: Record<Kind, number> = { rose: 0.38, tomato: 0.29 };
/** The most roses lying at one actor's feet: older ones fade as new ones land. */
const PILE = 10;

const rnd = (lo: number, hi: number) => lo + Math.random() * (hi - lo);

function part(layer: HTMLElement, cls: string, html: string | null, w: number, h = w) {
  const el = document.createElement("span");
  el.className = cls;
  if (html) el.innerHTML = html;
  el.style.width = `${w}px`;
  el.style.height = `${h}px`;
  layer.appendChild(el);
  return el;
}

/** The actor's figure, against the layer: the big screen is drawn at one size and scaled to fit. */
function box(layer: HTMLElement, fig: HTMLElement) {
  const L = layer.getBoundingClientRect();
  const F = fig.getBoundingClientRect();
  const sc = L.width / (layer.offsetWidth || L.width) || 1;
  return { x: (F.left - L.left) / sc, y: (F.top - L.top) / sc, w: F.width / sc, h: F.height / sc };
}

/** A rose or a tomato from the house to the actor: up from below the stage, in an arc, away from us. */
function throwAt(layer: HTMLElement, fig: HTMLElement, kind: Kind, still: boolean, land: () => void, pile: HTMLElement[]) {
  const W = layer.offsetWidth;
  const H = layer.offsetHeight;
  const f = box(layer, fig);
  if (!W || !H || !f.h) return;
  const size = f.h * SIZE[kind];
  // a rose at the heart, a tomato in the face (the figure stands in the middle of its box)
  const tx = f.x + f.w / 2 + rnd(-0.12, 0.12) * Math.min(f.w, f.h * 0.6);
  const ty = f.y + f.h * (kind === "rose" ? rnd(0.44, 0.56) : rnd(0.2, 0.32));
  const node = part(layer, `dm-fly is-${kind}`, kind === "rose" ? ROSE : TOMATO, size);
  gsap.set(node, { xPercent: -50, yPercent: -50 });
  if (still) {
    // reduced motion: nothing flies; the rose is at their feet, the splat on them, then gone
    land();
    if (kind === "rose") rest(layer, node, f, size, pile, true);
    else {
      node.remove();
      splat(layer, fig, tx, ty, size, true);
    }
    return;
  }
  const sx = W * rnd(0.12, 0.88);
  const sy = H + size;
  const peak = Math.min(sy, ty) - H * rnd(0.16, 0.3);
  // a quadratic curve with an even pace is a thrown thing's path; this control point puts its top at `peak`
  const cx = (sx + tx) / 2 + W * rnd(-0.05, 0.05);
  const cy = (4 * peak - sy - ty) / 2;
  const spin = (Math.random() < 0.5 ? -1 : 1) * (kind === "rose" ? rnd(380, 620) : rnd(160, 340));
  const setX = gsap.quickSetter(node, "x", "px");
  const setY = gsap.quickSetter(node, "y", "px");
  const setR = gsap.quickSetter(node, "rotation", "deg");
  const setS = gsap.quickSetter(node, "scale");
  const o = { t: 0 };
  const place = () => {
    const t = o.t;
    const u = 1 - t;
    setX(u * u * sx + 2 * u * t * cx + t * t * tx);
    setY(u * u * sy + 2 * u * t * cy + t * t * ty);
    setR(spin * t);
    setS(1.9 - 0.9 * t);
  };
  place();
  gsap.to(o, {
    t: 1,
    duration: rnd(0.6, 0.74),
    ease: "none",
    onUpdate: place,
    onComplete: () => {
      land();
      if (kind === "rose") {
        petals(layer, tx, ty, size);
        fig.querySelector(".pp-actor")?.dispatchEvent(new CustomEvent("pp:hit", { detail: "rose" }));
        fig.animate?.([{ translate: "0 0" }, { translate: "0 -6%" }, { translate: "0 0" }], { duration: 320, easing: "cubic-bezier(.2,.8,.3,1)" });
        rest(layer, node, f, size, pile, false);
      } else {
        gsap.to(node, { scaleX: 1.7, scaleY: 0.4, opacity: 0, duration: 0.1, ease: "power2.out", onComplete: () => node.remove() });
        splat(layer, fig, tx, ty, size, false);
      }
    },
  });
}

/** The rose drops at the actor's feet and lies there with the act's others. */
function rest(layer: HTMLElement, node: HTMLElement, f: { x: number; y: number; w: number; h: number }, size: number, pile: HTMLElement[], still: boolean) {
  const W = layer.offsetWidth;
  const H = layer.offsetHeight;
  const x = f.x + f.w / 2 + rnd(-0.3, 0.3) * Math.min(f.w, f.h * 0.7);
  const y = f.y + f.h - size * rnd(0.12, 0.3);
  const lie = (Math.random() < 0.5 ? -1 : 1) * rnd(62, 108);
  pile.push(node);
  while (pile.length > PILE) {
    const old = pile.shift()!;
    gsap.to(old, { opacity: 0, duration: 0.5, onComplete: () => old.remove() });
  }
  // lying still, it keeps its place as a share of the stage
  const settle = () => gsap.set(node, { x: 0, y: 0, left: `${(x / W) * 100}%`, top: `${(y / H) * 100}%` });
  if (still) {
    gsap.set(node, { x, y, rotation: lie, scale: 0.8 });
    gsap.fromTo(node, { opacity: 0 }, { opacity: 1, duration: 0.3, onComplete: settle });
    return;
  }
  const r0 = Number(gsap.getProperty(node, "rotation")) || 0;
  gsap.to(node, { x, y, rotation: Math.round(r0 / 360) * 360 + lie, scale: 0.8, duration: 0.6, ease: "bounce.out", onComplete: settle });
}

/** Petals burst out where the rose hit, flutter down and fade; a soft glow behind them. */
function petals(layer: HTMLElement, x: number, y: number, size: number) {
  const glow = part(layer, "dm-toss-glow", null, size * 1.6);
  gsap.set(glow, { xPercent: -50, yPercent: -50, x, y });
  gsap.fromTo(glow, { scale: 0.2, opacity: 0.9 }, { scale: 1.5, opacity: 0, duration: 0.55, ease: "power2.out", onComplete: () => glow.remove() });
  const n = 7;
  for (let k = 0; k < n; k++) {
    const p = part(layer, "dm-petal", PETAL, size * rnd(0.22, 0.34));
    const a = (k / n) * Math.PI * 2 + rnd(-0.3, 0.3);
    const d = size * rnd(0.6, 1.3);
    gsap.set(p, { xPercent: -50, yPercent: -50, x, y, rotation: rnd(0, 360), scale: 0.5 });
    gsap
      .timeline({ onComplete: () => p.remove() })
      .to(p, { x: x + Math.cos(a) * d, y: y + Math.sin(a) * d * 0.7 - size * 0.25, rotation: `+=${rnd(-160, 160)}`, scale: 1, duration: 0.42, ease: "power2.out" })
      .to(p, { x: `+=${rnd(-0.3, 0.3) * size}`, y: `+=${size * rnd(0.7, 1.4)}`, rotation: `+=${rnd(60, 160)}`, opacity: 0, duration: rnd(0.8, 1.3), ease: "power1.in" });
  }
}

/** The tomato bursts on the actor: a splat, juice flying, drips running down; they flinch. */
function splat(layer: HTMLElement, fig: HTMLElement, x: number, y: number, size: number, still: boolean) {
  const ss = size * 1.9;
  const sp = part(layer, "dm-splat", SPLAT, ss);
  gsap.set(sp, { xPercent: -50, yPercent: -50, x, y, rotation: rnd(0, 360) });
  if (still) {
    gsap
      .timeline({ onComplete: () => sp.remove() })
      .fromTo(sp, { opacity: 0 }, { opacity: 0.95, duration: 0.2 })
      .to(sp, { opacity: 0, duration: 0.8, delay: 2.4 });
    return;
  }
  gsap.fromTo(sp, { scale: 0.25 }, { scale: 1, duration: 0.22, ease: "back.out(2.6)" });
  const gone: HTMLElement[] = [sp];
  for (let k = Math.random() < 0.5 ? 2 : 3; k > 0; k--) {
    const d = part(layer, "dm-drip", null, ss * rnd(0.06, 0.09), ss * rnd(0.3, 0.6));
    gsap.set(d, { xPercent: -50, x: x + rnd(-0.22, 0.22) * ss, y: y + ss * rnd(0.05, 0.18), transformOrigin: "50% 0%", scaleY: 0 });
    gsap.to(d, { scaleY: 1, duration: rnd(1.4, 2.4), delay: rnd(0.2, 0.6), ease: "power1.in" });
    gone.push(d);
  }
  for (let k = 0; k < 6; k++) {
    const j = part(layer, "dm-juice", null, size * rnd(0.08, 0.15));
    const a = rnd(0, Math.PI * 2);
    const dist = size * rnd(0.6, 1.2);
    gsap.set(j, { xPercent: -50, yPercent: -50, x, y });
    gsap
      .timeline({ onComplete: () => j.remove() })
      .to(j, { x: x + Math.cos(a) * dist, y: y + Math.sin(a) * dist * 0.6 - size * 0.2, duration: 0.25, ease: "power2.out" })
      .to(j, { y: `+=${size * rnd(0.5, 1)}`, opacity: 0, duration: 0.5, ease: "power1.in" });
  }
  gsap.to(gone, { opacity: 0, duration: 0.9, delay: 3.4, onComplete: () => gone.forEach((g) => g.remove()) });
  fig.querySelector(".pp-actor")?.dispatchEvent(new CustomEvent("pp:hit", { detail: "tomato" }));
  fig.animate?.([{ rotate: "0deg" }, { rotate: "-8deg" }, { rotate: "5deg" }, { rotate: "-2deg" }, { rotate: "0deg" }], { duration: 520, easing: "ease-out" });
}

/**
 * What flies at the stage, over the actors: the roses and tomatoes as they're thrown (the room's
 * `toss` events), and the lines from the house. Each act starts with a swept stage. The room
 * cheers when the roses come thick and fast, and draws a breath at a storm of tomatoes.
 */
export function TossLayer({ v, sound, zh, big = false }: { v: DramaView; sound: boolean; zh: boolean; big?: boolean }) {
  const root = useRef<HTMLDivElement>(null);
  const live = useRef({ cast: v.cast, sound });
  live.current = { cast: v.cast, sound };
  const piles = useRef(new Map<string, HTMLElement[]>());
  const crowd = useRef({ hits: [] as { at: number; rose: boolean }[], sfxAt: 0, cheerAt: 0, oohAt: 0 });

  useEffect(() => {
    const layer = root.current;
    const kept = piles.current;
    return () => {
      if (layer) {
        gsap.killTweensOf(layer.querySelectorAll("*"));
        layer.replaceChildren();
      }
      kept.clear();
    };
  }, []);

  const landed = (rose: boolean) => {
    const c = crowd.current;
    const t = performance.now();
    c.hits = c.hits.filter((h) => t - h.at < 3000);
    c.hits.push({ at: t, rose });
    if (!live.current.sound) return;
    // one at a time, softer in a storm
    if (t - c.sfxAt > 90) {
      c.sfxAt = t;
      const calm = Math.min(1, 4 / c.hits.length);
      if (rose) dramaSfx.rose(0.6 + 0.4 * calm);
      else dramaSfx.splat(0.55 + 0.45 * calm);
    }
    const roses = c.hits.filter((h) => h.rose).length;
    if (roses >= 6 && t - c.cheerAt > 9000) {
      c.cheerAt = t;
      sfx.applause(1.6, 0.5);
    }
    if (c.hits.length - roses >= 4 && t - c.oohAt > 9000) {
      c.oohAt = t;
      dramaSfx.gasp(0.7);
    }
  };

  useRoomEvent((e) => {
    if (e.k !== "fx" || e.fx !== "toss" || !e.data) return;
    const layer = root.current;
    const [k, i] = e.data;
    const pid = live.current.cast[i]?.pid;
    if (!layer || !pid || (k !== 0 && k !== 1)) return;
    const fig = layer.parentElement?.querySelector<HTMLElement>(`.dm-actor[data-pid="${CSS.escape(pid)}"] .dm-actor-figure`);
    if (!fig) return;
    let pile = piles.current.get(pid);
    if (!pile) piles.current.set(pid, (pile = []));
    throwAt(layer, fig, k === 0 ? "rose" : "tomato", reduced(), () => landed(k === 0), pile);
  });

  return (
    <>
      <div className="dm-toss" ref={root} aria-hidden="true" />
      <Says v={v} zh={zh} big={big} sound={sound} />
    </>
  );
}

/* ------------------------------------------------------------------ the lines */

/** rows the lines fly in: on the big screen, on a phone's little stage */
const LANES = { big: 3, small: 2 };
/** seconds a line takes to cross an empty stage (they all move at one speed) */
const CROSS_S = 7;
/** seconds a line stands, faded in and out, with reduced motion (nothing flies) */
const STILL_S = 3.5;
/** the most a line waits for a free row before it's dropped (a flood of them) */
const WAIT_MAX_S = 6;

type Line = NonNullable<DramaView["says"]>[number];
type Fly = { key: number; line: Line; lane: number; dur: number; wait: number; span: number };

const lineText = (l: Line, zh: boolean) => l.t ?? (l.p !== undefined && SAYS[l.p] ? (zh ? SAYS[l.p].zh : SAYS[l.p].en) : "");

/** About how wide a line is at the stage's size: its face and name, then its words. */
function widthOf(text: string, name: string, em: number) {
  const w = (s: string) => Array.from(s).reduce((n, c) => n + (/[\u0000-ɏ]/.test(c) ? 0.6 : 1.1), 0);
  return Math.round((w(text) + w(name) * 0.75 + 3.4) * em);
}

/**
 * 飘弹幕 on the stage, as the DJ booth's are on its screen: each new line flies in from the right
 * across the top of the stage, over the set and clear of the actors' heads, with its sender's face
 * and name; the rows take turns so lines never run into each other, and a flood waits its turn or
 * is dropped. With reduced motion a line stands still at the left, fading in and out.
 */
function Says({ v, zh, big, sound }: { v: DramaView; zh: boolean; big: boolean; sound: boolean }) {
  const { room, now, nameOf } = useRoom();
  const [flying, setFlying] = useState<Fly[]>([]);
  const root = useRef<HTMLDivElement>(null);
  const seen = useRef(0);
  const freeAt = useRef<number[]>([]);
  const swishAt = useRef(0);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach((id) => window.clearTimeout(id)), []);

  useEffect(() => {
    const list = v.says ?? [];
    const t = now();
    // lines from before this stage was up (a screen opened late) don't fly again
    const fresh = list.filter((l) => l.n > seen.current && t - l.at < SAY_FRESH);
    for (const l of list) seen.current = Math.max(seen.current, l.n);
    const el = root.current;
    if (!fresh.length || !el) return;
    const still = reduced();
    const span = el.offsetWidth;
    const em = parseFloat(getComputedStyle(el).fontSize) || 16;
    const speed = span / CROSS_S;
    const lanes = big ? LANES.big : LANES.small;
    const clock = performance.now() / 1000;
    const add: Fly[] = [];
    for (const line of fresh) {
      const w = widthOf(lineText(line, zh), nameOf(line.by), em);
      // the row free soonest
      let lane = 0;
      for (let k = 1; k < lanes; k++) if ((freeAt.current[k] ?? 0) < (freeAt.current[lane] ?? 0)) lane = k;
      const wait = Math.max(0, (freeAt.current[lane] ?? 0) - clock);
      if (wait > WAIT_MAX_S) continue;
      const dur = still ? STILL_S : (span + w) / speed;
      // the next line in this row starts once this one's tail is in, with a gap
      freeAt.current[lane] = clock + wait + (still ? STILL_S : (w + em * 1.5) / speed);
      add.push({ key: line.n, line, lane, dur, wait, span });
    }
    if (!add.length) return;
    setFlying((f) => [...f, ...add]);
    for (const a of add) {
      timers.current.push(window.setTimeout(() => setFlying((f) => f.filter((x) => x.key !== a.key)), (a.wait + a.dur) * 1000 + 300));
      if (sound)
        timers.current.push(
          window.setTimeout(() => {
            const at = performance.now();
            if (at - swishAt.current < 250) return;
            swishAt.current = at;
            dramaSfx.swish();
          }, a.wait * 1000),
        );
    }
    // (each new list of lines once)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v.says]);

  const seats = room?.seats ?? [];
  return (
    <div className={`dm-says ${big ? "is-big" : ""}`} ref={root} aria-hidden="true">
      {flying.map((f) => {
        const seat = seats.find((s) => s.id === f.line.by);
        return (
          <div key={f.key} className="dm-say" style={{ ["--lane" as string]: f.lane, ["--dur" as string]: `${f.dur}s`, ["--wait" as string]: `${f.wait}s`, ["--span" as string]: `${f.span}px` }}>
            {seat && <SeatFace seat={seat} size={big ? 44 : 22} />}
            <span className="dm-say-who">{seat?.name ?? nameOf(f.line.by)}</span>
            <span className="dm-say-text">{lineText(f.line, zh)}</span>
          </div>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ on a phone */

/** The prop leaves the phone: up and away off the top of the screen (with reduced motion, a blink). `from`: where a flick let it go. */
function launch(btn: HTMLElement, kind: Kind, from?: { x: number; y: number; vx: number }) {
  const r = btn.getBoundingClientRect();
  const size = Math.min(r.height * 0.9, 64);
  const x = from?.x ?? r.left + r.width / 2;
  const y = from?.y ?? r.top + r.height / 2;
  const el = document.createElement("span");
  el.className = "dm-launch";
  el.innerHTML = kind === "rose" ? ROSE : TOMATO;
  Object.assign(el.style, { left: `${x - size / 2}px`, top: `${y - size / 2}px`, width: `${size}px`, height: `${size}px` });
  document.body.appendChild(el);
  const drift = from ? Math.max(-160, Math.min(160, from.vx * 240)) : rnd(-40, 40);
  const a = reduced()
    ? el.animate([{ opacity: 0 }, { opacity: 1, offset: 0.3 }, { opacity: 0 }], { duration: 360, easing: "ease-out" })
    : el.animate(
        [
          { transform: "translate(0, 0) rotate(0deg) scale(1)", opacity: 1 },
          { transform: `translate(${drift}px, ${-Math.max(280, y + size)}px) rotate(${rnd(-320, 320)}deg) scale(0.45)`, opacity: 0.2 },
        ],
        { duration: 640, easing: "cubic-bezier(.22,.7,.4,1)" },
      );
  a.onfinish = () => el.remove();
  a.oncancel = () => el.remove();
}

/** How far up a finger goes before a press on the rose is a flick of it. */
const FLICK = 26;

/**
 * 送花 and 扔番茄: the two big buttons. Tap one, or flick it up off the phone at the stage: it follows
 * the finger, and goes when it's let go. One every `TOSS_GAP`.
 */
export function TossRow({ to, onToss, held, shh }: { to: Actor; onToss: (kind: Kind, to: string) => void; held?: Kind; /** the host keeps this phone quiet: nothing leaves it, and a tap says so */ shh?: boolean }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const last = useRef(0);
  const drag = useRef<{ id: number; x: number; y: number; at: number; el: HTMLElement | null } | null>(null);
  const flicked = useRef(false);
  const throwIt = (kind: Kind, btn: HTMLElement, from?: { x: number; y: number; vx: number }) => {
    const t = performance.now();
    if (t - last.current < TOSS_GAP) return;
    last.current = t;
    onToss(kind, to.pid);
    if (shh) return;
    haptic(kind === "rose" ? 8 : [10, 24, 14]);
    launch(btn, kind, from);
  };
  const down = (e: ReactPointerEvent<HTMLButtonElement>) => {
    flicked.current = false;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, at: performance.now(), el: null };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const move = (kind: Kind) => (e: ReactPointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    if (!d.el && d.y - e.clientY > 10) {
      const el = document.createElement("span");
      el.className = "dm-launch";
      el.innerHTML = kind === "rose" ? ROSE : TOMATO;
      Object.assign(el.style, { left: "-32px", top: "-32px", width: "64px", height: "64px" });
      document.body.appendChild(el);
      d.el = el;
    }
    if (d.el) d.el.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
  };
  const up = (kind: Kind) => (e: ReactPointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    drag.current = null;
    if (!d || d.id !== e.pointerId) return;
    d.el?.remove();
    if (!d.el) return;
    // (a drag that ends isn't a click too)
    flicked.current = true;
    if (d.y - e.clientY > FLICK) throwIt(kind, e.currentTarget, { x: e.clientX, y: e.clientY, vx: (e.clientX - d.x) / Math.max(60, performance.now() - d.at) });
  };
  const cancel = () => {
    drag.current?.el?.remove();
    drag.current = null;
  };
  useEffect(() => cancel, []);
  const btn = (kind: Kind, label: string, forWhom: string) => (
    <button
      type="button"
      className={`dm-toss-btn is-${kind} ${held === kind ? "is-held" : ""}`}
      onPointerDown={down}
      onPointerMove={move(kind)}
      onPointerUp={up(kind)}
      onPointerCancel={cancel}
      onClick={(e) => {
        if (flicked.current) {
          flicked.current = false;
          return;
        }
        throwIt(kind, e.currentTarget);
      }}
    >
      <TossArt kind={kind} />
      <span>
        {label}
        <small>{forWhom}</small>
      </span>
    </button>
  );
  return (
    <div className="dm-toss-row" data-shh={shh || undefined}>
      {btn("rose", zh ? "送花" : "Rose", zh ? `给 ${to.name}` : `for ${to.name}`)}
      {btn("tomato", zh ? "扔番茄" : "Tomato", zh ? `砸 ${to.name}` : `at ${to.name}`)}
    </div>
  );
}

/** An actor's roses and tomatoes this act, small. */
export function Tally({ c }: { c?: [number, number] }) {
  if (!c || (!c[0] && !c[1])) return null;
  return (
    <span className="dm-toss-tally">
      {c[0] > 0 && (
        <span>
          <TossArt kind="rose" />
          {c[0]}
        </span>
      )}
      {c[1] > 0 && (
        <span>
          <TossArt kind="tomato" />
          {c[1]}
        </span>
      )}
    </span>
  );
}

/** Someone watching, at the bows: whom to throw at (with their roses and tomatoes so far), the two buttons, and a line to send. */
export function TossPad({ v, actors, onToss, onSay, shh }: { v: DramaView; actors: Actor[]; onToss: (kind: Kind, to: string) => void; onSay: (line: { p: number } | { t: string }) => void; /** what the host has no wish for from this phone (TossRow, SayStrip) */ shh?: { toss: boolean; say: boolean } }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const cheer = useCheer(v);
  const [to, setTo] = useState<string | null>(null);
  const target = actors.find((a) => a.pid === to) ?? actors[0];
  if (!target) return null;
  return (
    <section className="dm-house-box dm-toss-pad" aria-label={zh ? "台下送花、扔番茄" : "Roses and tomatoes"}>
      <p className="dm-house-head">
        <Flower2 size={16} strokeWidth={2.4} aria-hidden="true" />
        <strong>{zh ? "谢幕了，送花还是扔番茄？" : "The bows: roses or tomatoes?"}</strong>
        {actors.length === 1 && <Tally c={cheer[target.pid]} />}
      </p>
      {actors.length > 1 && (
        <div className="dm-toss-who" role="radiogroup" aria-label={zh ? "扔给谁" : "At whom"}>
          {actors.map((a) => (
            <button key={a.pid} type="button" role="radio" aria-checked={target.pid === a.pid} className={`dm-toss-chip ${target.pid === a.pid ? "is-on" : ""}`} onClick={() => setTo(a.pid)}>
              {a.face(30)}
              <span className="dm-toss-chip-name">{a.name}</span>
              <Tally c={cheer[a.pid]} />
            </button>
          ))}
        </div>
      )}
      <TossRow to={target} onToss={onToss} shh={shh?.toss} />
      <SayStrip onSay={onSay} shh={shh?.say} />
    </section>
  );
}

/**
 * 飘一句弹幕: the ready lines in a row to swipe through, one tap sends; the first opens a sheet for a
 * few words of one's own. One every few seconds: the row dims while the last is on its way.
 */
export function SayStrip({ onSay, shh }: { onSay: (line: { p: number } | { t: string }) => void; /** no lines now, from this phone or from any: a tap says so */ shh?: boolean }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const [open, setOpen] = useState(false);
  const [own, setOwn] = useState("");
  const [sentAt, setSentAt] = useState(0);
  const [, redraw] = useState(0);
  const wait = sentAt ? sentAt + SAY_GAP - Date.now() : 0;
  useEffect(() => {
    if (wait <= 0) return;
    const id = window.setTimeout(() => redraw((n) => n + 1), wait + 40);
    return () => window.clearTimeout(id);
  }, [sentAt]); // eslint-disable-line react-hooks/exhaustive-deps
  const ready = wait <= 0;
  const send = (line: { p: number } | { t: string }) => {
    if (!ready) return;
    onSay(line);
    if (shh) return;
    setSentAt(Date.now());
    haptic(6);
  };
  return (
    <>
      <div className={`dm-say-strip ${ready ? "" : "is-sent"}`} data-shh={shh || undefined} role="group" aria-label={zh ? "飘一句弹幕" : "Send a line across the stage"}>
        <button type="button" className="dm-say-chip is-own" onClick={() => (shh ? onSay({ t: "" }) : setOpen(true))}>
          <MessageSquareText size={16} aria-hidden="true" />
          {zh ? "自己写" : "Your own"}
        </button>
        {SAYS.map((s, i) => (
          <button key={i} type="button" className="dm-say-chip" aria-disabled={!ready} onClick={() => send({ p: i })}>
            {zh ? s.zh : s.en}
          </button>
        ))}
      </div>
      <Sheet open={open} onClose={() => setOpen(false)} lang={lang} title={zh ? "飘一句弹幕" : "Send a line across the stage"} gel="var(--gel-honey)">
        <form
          className="field dm-say-own"
          onSubmit={(e) => {
            e.preventDefault();
            const t = own.trim();
            if (!t || !ready) return;
            send({ t });
            setOwn("");
            setOpen(false);
          }}
        >
          <input value={own} maxLength={DANMU.chars} onChange={(e) => setOwn(e.target.value)} placeholder={zh ? "自己写一句" : "Your own words"} enterKeyHint="send" aria-label={zh ? "自己写一句弹幕" : "A line of your own"} autoFocus />
          <button type="submit" className="btn btn-primary dm-say-send" disabled={!ready || !own.trim()} aria-label={zh ? "发出去" : "Send"}>
            <SendHorizontal size={18} aria-hidden="true" />
          </button>
        </form>
        <p className="dm-house-note">{zh ? "带着你的头像和名字，从台上飘过去" : "It flies across the stage with your face and name"}</p>
      </Sheet>
    </>
  );
}

/** On an actor's phone: what the house has thrown at them this act. */
export function CheerPill({ v, me }: { v: DramaView; me: string }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const c = useCheer(v)[me];
  if (!c || (!c[0] && !c[1])) return null;
  return (
    <p className="dm-cheer-pill">
      <span>{zh ? "台下给你的" : "From the house"}</span>
      <span key={`r${c[0]}`} className="dm-cheer-n">
        <TossArt kind="rose" />
        {c[0]}
      </span>
      <span key={`t${c[1]}`} className="dm-cheer-n">
        <TossArt kind="tomato" />
        {c[1]}
      </span>
    </p>
  );
}
