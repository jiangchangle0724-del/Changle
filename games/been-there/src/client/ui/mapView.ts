// The board on a phone or a laptop at the size the player picked (prefs.mapSize: the menu, or the
// button on the screen). Small shows all of it; medium and large draw it bigger, and the screen shows
// part of it, which a finger (or the mouse) drags round. It is one CSS transform on .board-pan, the
// board's square on the screen (ui/frame.ts), round the board's own frame (.board-view, which a move's
// camera moves), written straight to the page on the animation clock, as the ride does: nothing is
// drawn again for it.
//
// The view follows the token of the team on turn, in step as it walks (so it never shows where a token
// will land before it gets there), until the player drags the map to look round: then it stays where
// they left it until the turn passes or the size changes. What it looks at stands in the middle of the
// part of the screen left free (`free`: a card or a sheet coming up moves the view over), kept near the
// board (`reach`). While a question about a space is up (where a jump would land: ui/aim.ts), the view
// looks at that space instead, zoomed in at least to the middle size (`aim`); a city tapped in a sheet,
// for a moment (ui/spot.ts, `look`).
// This phone's own move (ui/Ride.tsx) takes the
// view over where the map is (release), its camera starting from there and coming back to the map's
// size over where the token landed (adopt): one camera, no jump at either end. Every change of view
// eases toward where it's going; with reduced motion it is simply there.
//
// As the turn passes the view pushes in on the team now on turn, slowly, and comes back (TURN_PUSH):
// whose turn it is is where the camera goes. Not at the size that shows the whole board, which stays
// still; not with reduced motion; a finger on the map ends it.
import type { RefObject } from "preact";
import { useEffect, useLayoutEffect, useRef } from "preact/hooks";
import { angleOf, xy, type Rig } from "../art/RoundBoard";
import type { MapSize } from "../prefs";
import { hold, reach, soft, type Frame, type Free } from "./frame";

/** How much bigger than its square each size draws the board. */
export const ZOOM: Record<MapSize, number> = { s: 1, m: 1.5, l: 2.2 };

/** How quickly the view eases toward its size and toward the token (s: about two thirds of the way). */
const EASE_ZOOM = 0.13;
const EASE_FOLLOW = 0.2;
/** And toward the middle of what's free, as a card or a sheet comes up or goes. */
const EASE_FREE = 0.15;
/** How quickly it comes back to its reach, dragged or flicked past it. */
const EASE_BACK = 0.1;
/** A finger has to move this far (px) to drag the map rather than tap a city. */
const SLOP = 8;
/** A flick glides on, slowing by this much a second. */
const FRICTION = 5;
/** How long the view keeps an eye on a token after it moves: the walk waits for the thrower's beat
 * (ridePlan.ts) and takes up to 1.8 s. */
const WATCH_MS = 6000;
/** How long the view stays on a city this phone builds on (it comes up out of the ground: 0.8 s, a
 * hotel 1.3 s), or one tapped (ui/spot.ts), before it goes back to the team on turn. */
export const LOOK_MS = 2600;
/** Where on a city the view looks: between its buildings and its name (board units from the middle). */
const LOOK_R = 385;

/**
 * The turn passing: the view pushes in on the team now on turn and comes back, as a camera would. `by`
 * of the size's zoom closer at the most (an eighth); it starts `wait` ms after the turn passes (the view
 * is on its way over to them first) and stays in for `stay` ms. It goes in and comes out smoothly: two
 * eases in a row (`tin`, `tout` seconds each), so it neither starts nor stops suddenly, and a turn
 * passing in the middle of one (the computer teams play quickly) only dips it.
 */
export const TURN_PUSH = { by: 0.12, wait: 350, stay: 3200, tin: 0.4, tout: 0.55 };

/** A step of the push, `dt` seconds on: `a` eases toward `to` (1 in, 0 out) and `b`, how far in the view
 * is, toward `a`. */
export function pushStep(p: { a: number; b: number }, to: number, dt: number): void {
  const k = 1 - Math.exp(-dt / (to > p.b ? TURN_PUSH.tin : TURN_PUSH.tout));
  p.a += (to - p.a) * k;
  p.b += (p.a - p.b) * k;
  if (Math.abs(to - p.a) < 0.002 && Math.abs(to - p.b) < 0.002) p.a = p.b = to;
}

/** The move's camera (ui/Ride.tsx, its zoom and pan in board units) that shows the board as the map
 * does at zoom `z`, the board's point (cx, cy) in the middle of its square (`MapHand`). */
export const mapCam = (z: number, cx: number, cy: number) => ({ z, tx: -z * cx, ty: -z * cy });

export interface MapViewOptions {
  /** The size picked: 1 fits the whole board. */
  zoom: number;
  /** The seat whose token the view follows (the team on turn), or none. */
  follow: number | null;
  /** Changes when the turn passes: the view follows again, even after a drag. */
  turnKey: string;
  /** Changes when the followed token moves on: the view keeps up with it as it walks. */
  moveKey: string;
  reduced: boolean;
  /** As the turn passes, push in on the team now on turn by this much of the size's zoom (TURN_PUSH.by),
   * and come back. None or 0: the view only goes over to them. */
  turnPush?: number;
  /** A city to look at for a moment (one this phone just built on; a big rent paid there, pushing in
   * on it: `push`, the zoom to look at it with at least; one just bought, on its island: `spot`, a point of
   * the board instead), keyed so each looks again; from `from` (performance.now() ms: the rent's token
   * down on the city), or now, for `ms` (LOOK_MS). */
  look?: { at: number; key: string; from?: number; push?: number; spot?: [number, number]; ms?: number } | null;
  /** The space the question in play is about (ui/aim.ts: where a jump would land), looked at for as long
   * as the question is up, with the zoom `push` at least, in place of the token; keyed by the question.
   * On the phone asked (`mine`), even after a drag. */
  aim?: { at: number; key: string; push: number; mine: boolean; /** Where on it (board units from the middle; none: between its buildings and its name). */ r?: number } | null;
  /** Where a point of the board (board units, before the table turns) shows in its square, the table
   * turned to `rot`: board units from the square's middle (the board leaning back as it rests: the map
   * is the board as it shows). None: the table only turns. */
  place?: (x: number, y: number, rot: number) => [number, number];
  /** The board's square on the screen, and the part of the screen that's free now (ui/frame.ts): what the
   * view looks at stands in the middle of it. */
  frame: Frame;
  free: Free;
  /** How tall the board shows of its width, leaning back as it does. */
  tall: number;
  /** Two fingers on the board (a phone): pinched, the map zooms (and the size nearest when they let go is
   * picked: `onSize`; without it, two fingers do nothing here); twisted, the table turns (`onTurn`:
   * degrees past where it rests, and `done` when they let go); both moved up or down together, the board
   * leans back more or less (`onLean`: degrees more than it leans now, `done` when they let go). */
  onSize?: (size: MapSize) => void;
  onTurn?: (deg: number, done: boolean) => void;
  onLean?: (deg: number, done: boolean) => void;
}

/** How this phone's own move takes the view over, and gives it back (ui/Ride.tsx). The move's camera
 * works in the board's square: (cx, cy) here is the board's point that shows in the square's middle. */
export interface MapHand {
  /** The size picked. */
  zoom: number;
  /** The view as the map shows it now; from now on the move's camera draws it. */
  release(): { z: number; cx: number; cy: number };
  /** Where the map would rest at zoom `z`, looking at (x, y) (board units, as the board shows). */
  rest(x: number, y: number, z: number): [number, number];
  /** The move is over: the map shows the board at zoom `z` round (cx, cy), as the camera left it. */
  adopt(z: number, cx: number, cy: number): void;
}

export interface MapView extends Omit<MapHand, "zoom"> {
  /** Follow the team on turn again (after a drag). */
  recentre(): void;
  /** Look again where what's followed is, this frame (the table is being turned under it). */
  watch(): void;
}

/** What the map remembers between frames. Board units: the board is -500..500 across, as turned on screen. */
interface View {
  /** The board's point the view looks at, and where on the screen that shows (px: the middle of what's
   * free, eased there). */
  cx: number;
  cy: number;
  fx: number;
  fy: number;
  /** The zoom as drawn now (it eases toward the size picked). */
  z: number;
  /** The player dragged the map: it stays put until the turn passes. */
  held: boolean;
  /** A move's camera has the view (release, adopt). */
  ridden: boolean;
  /** A flick's glide, board units a second. */
  vx: number;
  vy: number;
  /** Keep watching the followed token until then (performance.now()). */
  until: number;
  /** The city looked at (`look`) from `lookFrom` until `lookUntil`, or none, and the zoom it's looked at with at least. */
  lookAt: number | null;
  lookFrom: number;
  lookUntil: number;
  lookPush: number;
  /** The point it looks at there (board units; null: the city on the ring). */
  lookSpot: [number, number] | null;
  raf: number;
  last: number;
  shown: string;
  /** The zoom while two fingers pinch it (null: none), and when a pinch last picked a size. */
  pinch: number | null;
  pinched: number;
  /** When the turn last passed (performance.now(); never: long ago), and how far the view has pushed in
   * on the team it passed to (pushStep). */
  turnAt: number;
  push: { a: number; b: number };
}

export function useMapView(wrap: RefObject<HTMLDivElement>, pan: RefObject<HTMLDivElement>, rig: RefObject<Rig | null>, o: MapViewOptions): MapView {
  const opts = useRef(o);
  opts.current = o;
  const view = useRef<View>({ cx: 0, cy: 0, fx: o.free.x, fy: o.free.y, z: Math.max(1, o.zoom), held: false, ridden: false, vx: 0, vy: 0, until: 0, lookAt: null, lookFrom: 0, lookUntil: 0, lookPush: 1, lookSpot: null, raf: 0, last: 0, shown: "", pinch: null, pinched: 0, turnAt: -1e12, push: { a: 0, b: 0 } });
  const kick = useRef<(watch?: number) => void>(() => {});
  const write = useRef<() => void>(() => {});

  useLayoutEffect(() => {
    const box = wrap.current;
    const layer = pan.current;
    if (!box || !layer) return;
    const v = view.current;
    /** Looking at a city now (`look`). */
    const looking = (now = performance.now()) => v.lookAt !== null && now >= v.lookFrom && now < v.lookUntil;
    /** The zoom the view eases to: the size picked, or more while it pushes in on a city (or a question's). */
    const goal = () => {
      if (v.pinch !== null) return v.pinch;
      const size = Math.max(1, opts.current.zoom);
      // (pushed in on the team on turn: not the size that shows the whole board)
      const pushed = size > 1.0005 ? size * (1 + (opts.current.turnPush ?? 0) * v.push.b) : size;
      return Math.max(pushed, looking() ? v.lookPush : 1, opts.current.aim?.push ?? 1);
    };
    /** Whether the view is to be pushed in on the team on turn now (`now`: performance.now(), as the
     * turn's passing was noted): for a while after the turn passes, unless a finger has the map. */
    const pushing = (now: number) => {
      const o = opts.current;
      if (!o.turnPush || o.reduced || v.held || v.pinch !== null || o.zoom <= 1.0005) return false;
      const t = now - v.turnAt - TURN_PUSH.wait;
      return t >= 0 && t < TURN_PUSH.stay;
    };
    /** Px to a board unit at zoom `z`. */
    const unit = (z: number) => Math.max(0.001, (z * opts.current.frame.size) / 1000);
    /** How far from the board's middle the view may look at zoom `z` (ui/frame.ts). */
    const lim = (z: number) => reach(z, opts.current.frame.size, opts.current.free, opts.current.tall);
    write.current = () => {
      const { z } = v;
      const { frame } = opts.current;
      let tf = "";
      if (!v.ridden && frame.size > 0) {
        const k = unit(z);
        const x = v.fx - frame.x - (v.cx + 500) * k;
        const y = v.fy - frame.y - (v.cy + 500) * k;
        // (at rest as laid out: nothing to move)
        if (Math.abs(z - 1) > 0.0005 || Math.abs(x) > 0.04 || Math.abs(y) > 0.04) tf = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${z.toFixed(4)})`;
      }
      if (tf !== v.shown) {
        v.shown = tf;
        layer.style.transform = tf;
      }
    };
    /** Where a point of the board shows in its square (board units from its middle), as the table is turned. */
    const shown = (x: number, y: number, r: Rig): [number, number] => {
      const rot = r.rotation();
      const place = opts.current.place;
      if (place) return place(x, y, rot);
      const a = (rot * Math.PI) / 180;
      return [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
    };
    /** Where the followed token stands now (or the city looked at, or the space a question is about), as
     * it shows in the square, or null. */
    const target = (): [number, number] | null => {
      const seat = opts.current.follow;
      const r = rig.current;
      if (r && v.lookAt !== null && looking()) {
        const [x, y] = v.lookSpot ?? xy(angleOf(v.lookAt), LOOK_R);
        return shown(x, y, r);
      }
      const aim = opts.current.aim;
      if (r && aim) {
        const [x, y] = xy(angleOf(aim.at), aim.r ?? LOOK_R);
        return shown(x, y, r);
      }
      if (seat === null || !r) return null;
      const el = r.svg.querySelector<SVGGElement>(`[data-seat="${seat}"]`);
      const x = Number(el?.dataset.x);
      const y = Number(el?.dataset.y);
      if (!el || !Number.isFinite(x) || !Number.isFinite(y)) return null;
      return shown(x, y, r);
    };

    // (`rx`, `ry`: where the finger has taken the view, before the reach holds it back)
    const drag = { id: -1, x0: 0, y0: 0, x: 0, y: 0, rx: 0, ry: 0, t: 0, on: false, vx: 0, vy: 0 };
    let swallowUntil = 0;

    const frame = (now: number) => {
      v.raf = 0;
      if (v.ridden) return;
      const o = opts.current;
      const real = v.last ? (now - v.last) / 1000 : 1 / 60;
      const dt = Math.min(0.05, real);
      v.last = now;
      const still = o.reduced;
      // (the push on the team on turn: in, or back out; by the clock even where frames come slowly, or
      // it would hardly have started before it's time to come back)
      const clock = performance.now();
      const pushTo = !drag.on && pushing(clock) ? 1 : 0;
      if (still) v.push.a = v.push.b = 0;
      else pushStep(v.push, pushTo, Math.min(0.25, real));
      const zt = goal();
      if (still) v.z = zt;
      else {
        v.z += (zt - v.z) * (1 - Math.exp(-dt / EASE_ZOOM));
        if (Math.abs(zt - v.z) < 0.002) v.z = zt;
      }
      // (a card or a sheet up, or gone: what's looked at goes over to the middle of what's free)
      const fx = o.free.x;
      const fy = o.free.y;
      const kf = still ? 1 : 1 - Math.exp(-dt / EASE_FREE);
      v.fx += (fx - v.fx) * kf;
      v.fy += (fy - v.fy) * kf;
      if (Math.abs(fx - v.fx) < 0.3 && Math.abs(fy - v.fy) < 0.3) {
        v.fx = fx;
        v.fy = fy;
      }
      // (and a push still to come, or on its way in or out)
      const pushBusy = !still && !!o.turnPush && (v.push.b !== pushTo || v.push.a !== pushTo || (clock < v.turnAt + TURN_PUSH.wait + TURN_PUSH.stay && !v.held && o.zoom > 1.0005));
      let busy = v.z !== zt || v.fx !== fx || v.fy !== fy || drag.on || pushBusy;
      const r = lim(zt);
      if (!drag.on && (v.vx || v.vy)) {
        // a flick glides on (and is soon stopped past the reach)
        v.cx += v.vx * dt;
        v.cy += v.vy * dt;
        const past = Math.abs(v.cx) > r.x || Math.abs(v.cy) > r.y;
        const f = Math.exp(-(past ? 5 * FRICTION : FRICTION) * dt);
        v.vx *= f;
        v.vy *= f;
        if (Math.hypot(v.vx, v.vy) < 15) v.vx = v.vy = 0;
        busy = true;
      } else if (!drag.on && !v.held) {
        const t = target();
        if (t) {
          const [tx, ty] = hold(t[0], t[1], r);
          const k = still ? 1 : 1 - Math.exp(-dt / EASE_FOLLOW);
          v.cx += (tx - v.cx) * k;
          v.cy += (ty - v.cy) * k;
          if (Math.abs(tx - v.cx) < 0.4 && Math.abs(ty - v.cy) < 0.4) {
            v.cx = tx;
            v.cy = ty;
          } else busy = true;
        }
        if (now < v.until) busy = true;
      }
      // (left past its reach by a finger, or by a size or a sheet that changed it: back to it)
      if (!drag.on && v.pinch === null) {
        const [bx, by] = hold(v.cx, v.cy, r);
        if (bx !== v.cx || by !== v.cy) {
          const k = still ? 1 : 1 - Math.exp(-dt / EASE_BACK);
          v.cx += (bx - v.cx) * k;
          v.cy += (by - v.cy) * k;
          if (Math.abs(bx - v.cx) < 0.3 && Math.abs(by - v.cy) < 0.3) {
            v.cx = bx;
            v.cy = by;
          } else busy = true;
        }
      }
      // (a city to push in on, even at the size that shows the whole board: wait for it, and see it through)
      if (v.lookAt !== null && now < v.lookUntil) busy = true;
      write.current();
      // (a layer of its own only while it moves: standing still, it's drawn sharp at its size)
      layer.classList.toggle("moving", busy && !still && Math.max(v.z, zt) > 1.0005);
      if (busy) v.raf = requestAnimationFrame(frame);
      else v.last = 0;
    };
    kick.current = (watch = 0) => {
      if (watch) v.until = Math.max(v.until, performance.now() + watch);
      if (!v.raf && !v.ridden) {
        v.last = 0;
        v.raf = requestAnimationFrame(frame);
      }
    };


    // Two fingers (a phone): pinch to zoom (and pan with them), twist to turn the table, both up or
    // down together to lean the board back more or less. The rest of the gesture is the board's.
    const fingers = new Map<number, { x: number; y: number }>();
    const two = {
      on: false,
      mode: "" as "" | "pinch" | "lean",
      ids: [0, 0],
      d0: 1,
      a0: 0,
      mx0: 0,
      my0: 0,
      z0: 1,
      bx: 0,
      by: 0,
      left: 0,
      top: 0,
      turn: 0,
      lean: 0,
      twisting: false,
      after: false,
    };
    /** The two fingers now: how far apart (px), at what angle (degrees), and their middle in the box. */
    const pair = () => {
      const [p, q] = two.ids.map((id) => fingers.get(id)!);
      return {
        d: Math.max(1, Math.hypot(q.x - p.x, q.y - p.y)),
        a: (Math.atan2(q.y - p.y, q.x - p.x) * 180) / Math.PI,
        mx: (p.x + q.x) / 2 - two.left,
        my: (p.y + q.y) / 2 - two.top,
      };
    };
    /** The size nearest zoom `z`. */
    const nearest = (z: number) =>
      (Object.keys(ZOOM) as MapSize[]).reduce((a, b) => (Math.abs(ZOOM[b] - z) < Math.abs(ZOOM[a] - z) ? b : a));
    /** The zoom two fingers ask for, held back a little past the smallest and the largest. */
    const pinched = (z: number) => (z < 1 ? 1 - (1 - z) * 0.35 : z > ZOOM.l ? Math.min(ZOOM.l + 0.5, ZOOM.l + (z - ZOOM.l) * 0.5) : z);
    const startTwo = () => {
      if (drag.on) box.classList.remove("dragging");
      drag.id = -1;
      drag.on = false;
      Object.assign(two, { on: true, after: true, mode: "", twisting: false, turn: 0, lean: 0 });
      two.ids = Array.from(fingers.keys()).slice(0, 2);
      const r = box.getBoundingClientRect();
      two.left = r.left;
      two.top = r.top;
      const g = pair();
      two.d0 = g.d;
      two.a0 = g.a;
      two.mx0 = g.mx;
      two.my0 = g.my;
      two.z0 = v.z;
      // (the point of the board between the fingers, which stays between them as they pinch)
      two.bx = v.cx + (g.mx - v.fx) / unit(v.z);
      two.by = v.cy + (g.my - v.fy) / unit(v.z);
      v.vx = v.vy = 0;
      v.held = true;
      for (const id of two.ids)
        try {
          box.setPointerCapture(id);
        } catch {
          // (a pointer that's already gone)
        }
    };
    const moveTwo = () => {
      const g = pair();
      const o = opts.current;
      const da = ((g.a - two.a0 + 540) % 360) - 180;
      if (!two.mode) {
        // (apart or round: a pinch; both along: the map goes with them; both up or down: the lean)
        if (Math.abs(g.d - two.d0) > 14 || Math.abs(da) > 10 || Math.abs(g.mx - two.mx0) > 16) two.mode = "pinch";
        else if (Math.abs(g.my - two.my0) > 16) two.mode = o.onLean ? "lean" : "pinch";
        else return;
      }
      if (two.mode === "lean") {
        // (up the screen, the board leans back further: seen from lower down)
        two.lean = -(g.my - two.my0) * 0.12;
        o.onLean?.(two.lean, false);
        return;
      }
      const z = pinched((two.z0 * g.d) / two.d0);
      v.pinch = z;
      v.z = z;
      const r = lim(z);
      v.cx = soft(two.bx - (g.mx - v.fx) / unit(z), r.x);
      v.cy = soft(two.by - (g.my - v.fy) / unit(z), r.y);
      // (a twist turns the table once it's clearly meant: past 12 degrees)
      if (!two.twisting && Math.abs(da) > 12) two.twisting = true;
      if (two.twisting && o.onTurn) {
        two.turn = da - Math.sign(da) * 12;
        o.onTurn(two.turn, false);
      }
      write.current();
      layer.classList.toggle("moving", z > 1.0005);
    };
    const endTwo = () => {
      two.on = false;
      const o = opts.current;
      if (two.mode === "lean") o.onLean?.(two.lean, true);
      if (two.mode === "pinch") {
        // the size nearest where the pinch left it, picked (the view stays where the fingers left it)
        const size = nearest(v.pinch ?? v.z);
        v.pinch = null;
        v.pinched = performance.now();
        o.onSize?.(size);
        if (two.twisting) o.onTurn?.(two.turn, true);
      }
      swallowUntil = performance.now() + 400;
      kick.current();
    };

    const down = (e: PointerEvent) => {
      if (e.pointerType === "touch" && !v.ridden && opts.current.onSize) {
        // (a first finger starts afresh: none of an earlier touch is still down)
        if (e.isPrimary) {
          fingers.clear();
          two.after = false;
        }
        fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (fingers.size === 2 && !two.on && !(e.target as Element | null)?.closest?.("button, a, input, select, .sheet-bg")) {
          startTwo();
          return;
        }
      }
      // (one finger still down after two doesn't start a drag)
      if (two.on || two.after) return;
      if (v.ridden || drag.id !== -1 || (e.pointerType === "mouse" && e.button !== 0)) return;
      if ((e.target as Element | null)?.closest?.("button, a, input, select, .sheet-bg")) return;
      drag.id = e.pointerId;
      drag.x0 = drag.x = e.clientX;
      drag.y0 = drag.y = e.clientY;
      drag.t = e.timeStamp;
      drag.on = false;
      drag.vx = drag.vy = 0;
      v.vx = v.vy = 0;
    };
    const move = (e: PointerEvent) => {
      const f = fingers.get(e.pointerId);
      if (f) {
        f.x = e.clientX;
        f.y = e.clientY;
        if (two.on && two.ids.includes(e.pointerId) && !v.ridden) {
          moveTwo();
          return;
        }
      }
      if (e.pointerId !== drag.id || v.ridden) return;
      if (!drag.on) {
        if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < SLOP) return;
        drag.on = true;
        v.held = true;
        try {
          box.setPointerCapture(e.pointerId);
        } catch {
          // (a pointer that's already gone)
        }
        box.classList.add("dragging");
        // from where the map is drawn now (a follow or a glide may have been under way)
        drag.rx = v.cx;
        drag.ry = v.cy;
        kick.current();
      }
      const u = 1 / unit(v.z);
      const dx = (e.clientX - drag.x) * u;
      const dy = (e.clientY - drag.y) * u;
      drag.rx -= dx;
      drag.ry -= dy;
      const r = lim(goal());
      v.cx = soft(drag.rx, r.x);
      v.cy = soft(drag.ry, r.y);
      const dt = Math.max(8, e.timeStamp - drag.t) / 1000;
      drag.vx = 0.6 * (-dx / dt) + 0.4 * drag.vx;
      drag.vy = 0.6 * (-dy / dt) + 0.4 * drag.vy;
      drag.x = e.clientX;
      drag.y = e.clientY;
      drag.t = e.timeStamp;
      // (under the finger at once, not a frame later)
      write.current();
    };
    const up = (e: PointerEvent) => {
      if (fingers.delete(e.pointerId)) {
        if (two.on && two.ids.includes(e.pointerId)) endTwo();
        if (!fingers.size) two.after = false;
      }
      if (e.pointerId !== drag.id) return;
      drag.id = -1;
      if (!drag.on) return;
      drag.on = false;
      box.classList.remove("dragging");
      // the click a drag can leave behind isn't a tap on a city
      swallowUntil = performance.now() + 400;
      // a flick (still moving as it let go) glides on
      if (!opts.current.reduced && e.type === "pointerup" && e.timeStamp - drag.t < 90) {
        const speed = Math.hypot(drag.vx, drag.vy);
        const most = 2400;
        const k = speed > most ? most / speed : 1;
        v.vx = drag.vx * k;
        v.vy = drag.vy * k;
      }
      kick.current();
    };
    const click = (e: MouseEvent) => {
      if (performance.now() > swallowUntil) return;
      swallowUntil = 0;
      e.stopPropagation();
      e.preventDefault();
    };
    // Ctrl and the wheel (a laptop's two-finger pinch on its pad): zoom about the pointer, then the
    // nearest size is picked.
    let wheelEnd = 0;
    const wheel = (e: WheelEvent) => {
      if (!e.ctrlKey || v.ridden || !opts.current.onSize) return;
      e.preventDefault();
      const r = box.getBoundingClientRect();
      const mx = e.clientX - r.left;
      const my = e.clientY - r.top;
      const z0 = v.z;
      const bx = v.cx + (mx - v.fx) / unit(z0);
      const by = v.cy + (my - v.fy) / unit(z0);
      const z = Math.max(1, Math.min(ZOOM.l + 0.4, z0 * Math.exp(-e.deltaY * 0.01)));
      v.pinch = z;
      v.z = z;
      v.held = true;
      const lm = lim(z);
      [v.cx, v.cy] = hold(bx - (mx - v.fx) / unit(z), by - (my - v.fy) / unit(z), lm);
      write.current();
      clearTimeout(wheelEnd);
      wheelEnd = window.setTimeout(() => {
        v.pinch = null;
        v.pinched = performance.now();
        opts.current.onSize?.(nearest(z));
        kick.current();
      }, 260);
    };
    // (Safari zooms the page on its own pinch whatever the board says: on the board, the map's pinch)
    const gesture = (e: Event) => {
      if (opts.current.onSize) e.preventDefault();
    };
    box.addEventListener("gesturestart", gesture);
    box.addEventListener("wheel", wheel, { passive: false });
    box.addEventListener("pointerdown", down);
    box.addEventListener("pointermove", move);
    box.addEventListener("pointerup", up);
    box.addEventListener("pointercancel", up);
    box.addEventListener("click", click, true);
    kick.current(WATCH_MS);
    return () => {
      cancelAnimationFrame(v.raf);
      v.raf = 0;
      clearTimeout(wheelEnd);
      box.removeEventListener("gesturestart", gesture);
      box.removeEventListener("wheel", wheel);
      box.removeEventListener("pointerdown", down);
      box.removeEventListener("pointermove", move);
      box.removeEventListener("pointerup", up);
      box.removeEventListener("pointercancel", up);
      box.removeEventListener("click", click, true);
    };
  }, []);

  // The turn passes, or a size is picked: follow the team on turn again, whatever the player looked at
  // (not a size a pinch picked: the view stays where the fingers left it).
  const turnWas = useRef(o.turnKey);
  useEffect(() => {
    const v = view.current;
    if (o.turnKey !== turnWas.current || performance.now() - v.pinched > 1000) v.held = false;
    // (it has passed while the map was at an island, for a city just bought: on to the next team, then)
    if (o.turnKey !== turnWas.current && v.lookSpot) v.lookUntil = Math.min(v.lookUntil, performance.now() + 150);
    // (the turn has passed: in on the team it passed to)
    if (o.turnKey !== turnWas.current && o.turnPush && !o.reduced) v.turnAt = performance.now();
    turnWas.current = o.turnKey;
    kick.current(WATCH_MS);
  }, [o.turnKey, o.zoom]);
  // The token moves on: ease along with it.
  useEffect(() => {
    kick.current(WATCH_MS);
  }, [o.moveKey, o.follow, o.reduced]);
  // A card or a sheet comes up or goes: over to the middle of what's free. The screen turned or changed
  // its size (the board's square with it): there at once, before it's painted.
  const { frame, free } = o;
  useLayoutEffect(() => {
    const v = view.current;
    v.fx = free.x;
    v.fy = free.y;
    write.current();
  }, [frame.size, frame.x, frame.y]);
  useEffect(() => {
    kick.current();
  }, [free.x, free.y, free.w, free.h, frame.size]);
  // A city built on: look at it for a moment (even after a drag), then back to the team on turn.
  useEffect(() => {
    const v = view.current;
    if (!o.look) return;
    const now = performance.now();
    v.lookAt = o.look.at;
    v.lookFrom = Math.max(now, o.look.from ?? now);
    v.lookUntil = v.lookFrom + (o.look.ms ?? LOOK_MS);
    v.lookPush = o.look.push ?? 1;
    v.lookSpot = o.look.spot ?? null;
    v.held = false;
    v.vx = v.vy = 0;
    kick.current(v.lookUntil - now + 1500);
  }, [o.look?.key]);
  // A question about a space comes up: go there (the phone asked, even after a drag); answered, back to
  // the team on turn.
  useEffect(() => {
    const v = view.current;
    if (o.aim?.mine) {
      v.held = false;
      v.vx = v.vy = 0;
    }
    kick.current(WATCH_MS);
  }, [o.aim?.key]);

  /** How far a place on the screen (px) is from the middle of the board's square, in board units at zoom `z`. */
  const off = (axis: "x" | "y", at: number, z: number) => {
    const { frame } = opts.current;
    return ((at - frame[axis] - frame.size / 2) * 1000) / (z * Math.max(1, frame.size));
  };
  return {
    recentre: () => {
      const v = view.current;
      v.held = false;
      v.vx = v.vy = 0;
      kick.current(WATCH_MS);
    },
    watch: () => kick.current(),
    release: () => {
      const v = view.current;
      const z = v.z;
      const out = { z, cx: v.cx - off("x", v.fx, z), cy: v.cy - off("y", v.fy, z) };
      cancelAnimationFrame(v.raf);
      v.raf = 0;
      v.vx = v.vy = 0;
      v.ridden = true;
      // (the move's camera starts from the view as pushed in as it is, and gives it back at the size's own)
      v.turnAt = -1e12;
      v.push.a = v.push.b = 0;
      pan.current?.classList.remove("moving");
      write.current();
      return out;
    },
    rest: (x, y, z) => {
      const { frame, free, tall } = opts.current;
      const [cx, cy] = hold(x, y, reach(z, frame.size, free, tall));
      return [cx - off("x", free.x, z), cy - off("y", free.y, z)];
    },
    adopt: (z, cx, cy) => {
      const v = view.current;
      v.ridden = false;
      v.held = false;
      // (the turn passed while the token was still walking: in on the next team now that the map is back)
      if (v.turnAt > -1e11) v.turnAt = performance.now();
      v.z = z;
      v.fx = opts.current.free.x;
      v.fy = opts.current.free.y;
      v.cx = cx + off("x", v.fx, z);
      v.cy = cy + off("y", v.fy, z);
      write.current();
      kick.current(WATCH_MS);
    },
  };
}
