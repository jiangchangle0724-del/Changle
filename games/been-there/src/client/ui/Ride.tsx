// Plays a move on the board (ridePlan.ts works out what to play and when). Three ways:
//  - "fp", the throwing team's phone: the camera pushes in behind the token (without turning),
//    follows it round the ring (60 degrees a second at most) and pulls back out without turning.
//    The 3D camera looks ahead and closes in as the traveler arrives (rideCam.ts).
//  - "flat", the same beats on the board as it rests (leaning back as on a table, and no further):
//    reduced motion, the menu's setting off, a throw that stays put, or a tap that skipped the ride.
//  - "tv", the big screen: a small push in (1.4×) and a pan after the token, flat; with the 3D board
//    in its room the camera comes down as well (TV, below).
// The token is drawn here, standing over the board; so are the dice, the departures board that
// flips up the cities passed (a real split-flap module turns a flap every 0.1 s: two flaps a space;
// a phone's own, in the corner of the sky: the big screen has its own, ui/Departures.tsx),
// the stamp that comes down beside the token on landing and the city's name. The whole move is one
// loop on the animation clock, from the server's moment of the throw.
import { useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { BOARD, CITY_AT, GROUPS, JOURNEY_CARDS, POSTCARDS } from "../../engine";
import type { DiceId } from "../../room/protocol";
import { CharacterArt, type Mood } from "../art/characters";
import { Dice } from "../art/dice";
import { TOKEN_R, TOKEN_SCALE, angleOf, pressSpace, xy, type Rig } from "../art/RoundBoard";
import { CODE, StampArt } from "../art/stamps";
import { turnStep } from "../art/turn";
import { BUZZ, buzz, holdShake } from "../controls";
import { getLang, money, spaceName, t, tx } from "../i18n";
import { sfx } from "../sound";
import { serverNow } from "../store";
import { reducedMotion } from "../motion";
import { mapCam, type MapHand } from "./mapView";
import { BEAT, beatsOf, noteStamp, stride, type RidePlan } from "./ridePlan";
import { shotAt, type Shot } from "./rideCam";
import { realStamp, stage } from "./stage3d";
import { paintStamp } from "./stampPaint";
import { DoublesCall, doublesKind } from "./Doubles";
import { inHandLately } from "./throwing";

const N = BOARD.length;

/** The first-person camera: zoom, where the token stands in view (viewBox units: a little off the
 * middle, three quarters down), the lean (degrees), the lens (board widths) and how much bigger the
 * leaning board is drawn than its box, so its near edge reaches the bottom. The token stands at
 * 9 o'clock, so the way ahead runs up the screen. */
export const CAM = { z: 1.9, ax: 40, ay: 250, tilt: 52, lens: 1.6, grow: 1.25, low: 62 };
/** The big screen only pushes in this far, flat, and pans this much of the way to the token. With the
 * 3D board in its room it comes down too, `low` degrees lower, and closer (`zLow`): a camera at the
 * table's edge, looking across the board at the travelers and into the room beyond. */
const TV = { z: 1.4, pan: 0.55, low: 24, zLow: 1.7 };
/** How long a move's camera takes to come along from where it was, where that's not at rest (ms). */
const COME_ALONG = 700;
/** The camera turns 60 degrees a second at most, and eases in and out of it. */
export const TURN = { max: 60, accel: 300 };
/** Where the stamp comes down: beside the token, on the plain band inside the ring. */
const INK_R = TOKEN_R - 104;
/** What the close camera can read: the spaces either side of the token at 9 o'clock. */
const NEAR = { at: 270, span: 32 };

const ease = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
const back = (p: number) => 1 + 2.6 * Math.pow(p - 1, 3) + 1.6 * Math.pow(p - 1, 2);
const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
export const near = (from: number, to: number) => from + (((((to - from) % 360) + 540) % 360) - 180);
const wrap = (at: number) => ((Math.round(at) % N) + N) % N;

/** The table's angle that brings ring position `pos` (in spaces) to 9 o'clock, where the camera pushes in. */
export const anchorRot = (pos: number) => 270 - angleOf(pos);

export interface Cam {
  z: number;
  tx: number;
  ty: number;
  rot: number;
  /** The lean back (degrees). */
  tilt: number;
  /** How much bigger the leaning board is drawn than its box (about the camera's point). */
  g: number;
  /** How far into the first-person ride: the sky behind the board (0 to 1). */
  fade: number;
  /** A phone's bigger map over the board as it shows (ui/mapView.ts, the board leaning back): zoomed
   * `mz` round the box's middle, then moved over (mx, my) (board units). None: 1, 0, 0. */
  mz?: number;
  mx?: number;
  my?: number;
}

/**
 * The whole board at rest, leaning back `lean` degrees as a board on a table does (the big screen, a
 * laptop showing all of it: ui/Board.tsx boardLean), drawn as big as fits its box and in the middle of
 * it: how much bigger (g) and how far down (ty, board units), worked out once for each lean. The board
 * reaches 0.52 of its box from the middle, its edge and its shadow on the table under it included.
 */
const FIT_R = 0.52;
const fits = new Map<number, { g: number; ty: number; h: number }>();
export function leanFit(lean: number): { g: number; ty: number; h: number } {
  const known = fits.get(lean);
  if (known) return known;
  const th = (lean * Math.PI) / 180;
  const oy = (CAM.ay + 500) / 1000;
  // Where the board's edge shows (box widths), drawn g bigger and moved ty down (box widths).
  const extent = (g: number, ty: number) => {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (let i = 0; i < 72; i++) {
      const a = (i / 72) * 2 * Math.PI;
      const dx = FIT_R * Math.sin(a) * g;
      const dy = (0.5 - FIT_R * Math.cos(a) + ty - oy) * g;
      const w = CAM.lens / (CAM.lens - dy * Math.sin(th));
      x0 = Math.min(x0, 0.5 + dx * w);
      x1 = Math.max(x1, 0.5 + dx * w);
      y0 = Math.min(y0, oy + dy * Math.cos(th) * w);
      y1 = Math.max(y1, oy + dy * Math.cos(th) * w);
    }
    return { x0, x1, y0, y1 };
  };
  // (for a size, the shift that puts it in the middle; then the biggest size that fits)
  const centred = (g: number) => {
    let ty = 0;
    for (let i = 0; i < 24; i++) {
      const e = extent(g, ty);
      ty -= ((e.y0 + e.y1) / 2 - 0.5) / Math.max(0.2, g * Math.cos(th));
    }
    return ty;
  };
  let lo = 0.5;
  let hi = 1.6;
  for (let i = 0; i < 30; i++) {
    const g = (lo + hi) / 2;
    const e = extent(g, centred(g));
    if (e.x0 >= 0 && e.x1 <= 1 && e.y0 >= 0 && e.y1 <= 1) lo = g;
    else hi = g;
  }
  const at = centred(lo);
  const e = extent(lo, at);
  // (`h`: how tall it shows then, of its box)
  const out = { g: lo, ty: at * 1000, h: e.y1 - e.y0 };
  fits.set(lean, out);
  return out;
}

/** The board at rest: flat, or leaning back `lean` degrees, all of it in its box. */
export const rest = (rot: number, lean = 0): Cam => {
  if (lean < 0.05) return { z: 1, tx: 0, ty: 0, rot, tilt: 0, g: 1, fade: 0 };
  const f = leanFit(lean);
  return { z: 1, tx: 0, ty: f.ty, rot, tilt: lean, g: f.g, fade: 0 };
};
// (with the 3D board in its room the camera comes down lower, `low`: there's a room to look across
// the table into, where the drawn board had a sky)
function ridePose(rot: number, shot?: Shot): Cam {
  const z = CAM.z * (shot?.zoom ?? 1);
  // Keep the point ahead at the same spot on screen, even when the turn
  // speed limit leaves it a little past 9 o'clock. Zoom about that point.
  const [x, y] = shot ? xy(angleOf(shot.look) + rot, TOKEN_R) : [-TOKEN_R, 0];
  const tilt = (stage.room?.walls ? CAM.low : CAM.tilt) + (shot?.lower ?? 0);
  return { z, tx: CAM.ax - z * x, ty: CAM.ay - z * y, rot, tilt, g: CAM.grow, fade: 1 };
}
export const mix = (a: Cam, b: Cam, p: number): Cam => ({
  z: lerp(a.z, b.z, p),
  tx: lerp(a.tx, b.tx, p),
  ty: lerp(a.ty, b.ty, p),
  rot: lerp(a.rot, b.rot, p),
  tilt: lerp(a.tilt, b.tilt, p),
  g: lerp(a.g, b.g, p),
  fade: lerp(a.fade, b.fade, p),
  mz: lerp(a.mz ?? 1, b.mz ?? 1, p),
  mx: lerp(a.mx ?? 0, b.mx ?? 0, p),
  my: lerp(a.my ?? 0, b.my ?? 0, p),
});
/** At rest, the board as a phone's map shows it (ui/mapView.ts): zoomed `z` with (cx, cy) in the middle of
 * its square, the board as it shows there, leaning back `lean` degrees (flat, the camera's own zoom and
 * pan; leaning, the map's, over the board as it leans). */
const home = (rot: number, z: number, cx: number, cy: number, lean = 0): Cam => {
  if (Math.abs(z - 1) <= 0.0005 && !cx && !cy) return rest(rot, lean);
  const m = mapCam(z, cx, cy);
  return lean < 0.05 ? { ...m, rot, tilt: 0, g: 1, fade: 0 } : { ...rest(rot, lean), mz: z, mx: m.tx, my: m.ty };
};
/** Where the token on ring position `pos` (in spaces) shows in the board's box at rest (board units from
 * its middle), the board turned to `rot` and leaning back `lean`: where the map looks to see it. */
const onScreen = (pos: number, rot: number, lean = 0): [number, number] => {
  const [x, y] = xy(angleOf(pos), TOKEN_R);
  if (lean >= 0.05) {
    const p = project(x, y, rest(rot, lean), 1000);
    return [p.x - 500, p.y - 500];
  }
  const a = (rot * Math.PI) / 180;
  return [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
};
/** The big screen's push in, after the token: on the board as it rests (leaning back, `lean`), or from
 * lower down where the 3D board is in its room. */
function tvPose(pos: number, rot: number, lean = 0, shot?: Shot): Cam {
  const [bx, by] = xy(angleOf(pos), TOKEN_R);
  const a = (rot * Math.PI) / 180;
  const rx = bx * Math.cos(a) - by * Math.sin(a);
  const ry = bx * Math.sin(a) + by * Math.cos(a);
  const room = !!stage.room?.walls && lean >= 0.05;
  const z = (room ? TV.zLow : TV.z) * (shot?.zoom ?? 1);
  // Fit only the fixed base pose. The arrival's changing tilt needs no new fit.
  const base = rest(rot, lean + (room ? TV.low : 0));
  return { ...base, z, tilt: base.tilt + (shot?.lower ?? 0), tx: -rx * z * TV.pan, ty: base.ty - ry * z * TV.pan };
}

/** Where a point of the board (board units, before the table turns) shows on screen, in px from the
 * board's top left corner, and how much bigger or smaller it looks there. */
export function project(bx: number, by: number, c: Cam, size: number) {
  const a = (c.rot * Math.PI) / 180;
  const rx = bx * Math.cos(a) - by * Math.sin(a);
  const ry = bx * Math.sin(a) + by * Math.cos(a);
  const k = size / 1000;
  const px = (c.z * rx + c.tx + 500) * k;
  const py = (c.z * ry + c.ty + 500) * k;
  let out = { x: px, y: py, s: c.z * k };
  if (c.tilt >= 0.05) {
    // The lean: about a line across the board through the camera's point (the transform origin).
    const ox = size / 2;
    const oy = (CAM.ay + 500) * k;
    const th = (c.tilt * Math.PI) / 180;
    const dx = (px - ox) * c.g;
    const dy = (py - oy) * c.g;
    const z = dy * Math.sin(th);
    const lens = CAM.lens * size;
    const w = lens / (lens - z);
    out = { x: ox + dx * w, y: oy + dy * Math.cos(th) * w, s: w * c.g * c.z * k };
  }
  // A phone's bigger map, over the board as it shows (round the box's middle).
  const mz = c.mz ?? 1;
  if (mz === 1 && !c.mx && !c.my) return out;
  const h = size / 2;
  return { x: h + (c.mx ?? 0) * k + mz * (out.x - h), y: h + (c.my ?? 0) * k + mz * (out.y - h), s: out.s * mz };
}

/**
 * Where the big screen's centre card goes as the camera moves (`.board-cam`): over the middle of the board
 * as it shows, as big as the board is drawn there, upright.
 */
function camLayerTransform(c: Cam, size: number): string {
  const k = size / 1000;
  if (c.tilt < 0.05) return c.z === 1 && !c.tx && !c.ty ? "" : `translate(${(c.tx * k).toFixed(1)}px, ${(c.ty * k).toFixed(1)}px) scale(${c.z.toFixed(4)})`;
  const mid = project(0, 0, c, size);
  return `translate(${(mid.x - size / 2).toFixed(1)}px, ${(mid.y - size / 2).toFixed(1)}px) scale(${(mid.s / k).toFixed(4)})`;
}

/** Put the big screen's centre card (`.board-cam`) where the board's middle is, for camera `c`. */
export function placeCamLayers(layers: HTMLElement[], c: Cam, size: number) {
  const tf = camLayerTransform(c, size);
  for (const layer of layers) if (layer.style.transform !== tf) layer.style.transform = tf;
}

/**
 * Put the camera over the board: the whole drawing moves as one, by a single CSS transform (zoom, pan,
 * the turn past the table's own angle `drawn`, and the lean back), so the browser only moves what it
 * has already painted, frame after frame. Written only when it changes. `size`: the board's width.
 */
export function viewBoard(svg: HTMLElement | SVGElement, c: Cam, drawn: number, size: number) {
  // (the 3D layer's camera is this one: ui/World3D.tsx)
  stage.cam = { c, size, el: svg };
  const k = size / 1000;
  const turn = c.rot - drawn;
  const mz = c.mz ?? 1;
  const mapped = Math.abs(mz - 1) > 0.0001 || !!c.mx || !!c.my;
  const still = !mapped && c.tilt < 0.05 && c.z === 1 && !c.tx && !c.ty && Math.abs(turn) < 0.01;
  // (about a line across the board at the camera's point; the zoom and the turn about its middle; a
  // phone's bigger map over all of it, as the board shows, round the box's middle)
  const ay = CAM.ay * k;
  const core = still
    ? ""
    : `${mapped ? `translate(${((c.mx ?? 0) * k).toFixed(1)}px, ${(((c.my ?? 0) + (mz - 1) * CAM.ay) * k).toFixed(1)}px) scale(${mz.toFixed(4)}) ` : ""}` +
      `${c.tilt >= 0.05 ? `perspective(${Math.round(CAM.lens * size)}px) rotateX(${c.tilt.toFixed(2)}deg) scale(${c.g.toFixed(4)}) ` : ""}` +
      `translate(${(c.tx * k).toFixed(1)}px, ${(c.ty * k - ay).toFixed(1)}px) scale(${c.z.toFixed(4)}) rotate(${turn.toFixed(2)}deg) translate(0px, ${ay.toFixed(1)}px)`;
  // A board drawn bigger than it shows (`data-draw`, ui/Board.tsx DRAW) is shrunk back last, about the
  // same point: the same picture on the screen, painted with more pixels.
  const R = Number((svg as HTMLElement).dataset?.draw) || 1;
  const tf =
    R > 1
      ? `translate(${(-(R - 1) * 0.5 * size).toFixed(1)}px, ${(-(R - 1) * ((CAM.ay + 500) / 1000) * size).toFixed(1)}px)${core ? ` ${core}` : ""} scale(${(1 / R).toFixed(4)})`
      : core;
  if (svg.style.transform !== tf) {
    svg.style.transformOrigin = `50% ${(CAM.ay + 500) / 10}%`;
    svg.style.transform = tf;
  }
}

/** Stamp ink on the navy board: each region's colour, lightened so it reads on the dark. */
const BOARD_INK: Record<number, string> = { 1: "#d9a877", 2: "#8fd0f5", 3: "#e8a8cf", 4: "#f5c060", 5: "#f59e66", 6: "#f0e27f", 7: "#4fd3a6", 8: "#6ab8ee" };

/** The stamp for where the token lands: a city's passport stamp, or a plain one with the space's name. */
export function LandStamp({ at }: { at: number }) {
  const city = CITY_AT[at];
  const lang = getLang();
  if (city) return <StampArt id={city.id} lang={lang} ink={BOARD_INK[city.group]} />;
  const sp = BOARD[at];
  const ink = sp.k === "expired" ? "#ff6b82" : "var(--board-ink)";
  return (
    <g fill="none" stroke={ink} stroke-linejoin="round">
      <rect x="-56" y="-30" width="112" height="60" rx="6" stroke-width="3.2" />
      <rect x="-49" y="-23" width="98" height="46" rx="3" stroke-width="1.4" />
      <text y="6" text-anchor="middle" fill={ink} stroke="none" font-size="19" font-weight="800" class="stamp-word" textLength={spaceName(at).length > 4 ? 88 : undefined} lengthAdjust="spacingAndGlyphs">
        {spaceName(at)}
      </text>
    </g>
  );
}

type Row = { at: number; kind: "pass" | "salary" | "card" | "stay"; space: number; amount?: number; card?: string };

/** The departures board's rows, and when each flips up (ms after the start). */
export function rowsOf(plan: RidePlan): Row[] {
  const rows: Row[] = [];
  const T = plan.t;
  plan.legs.forEach((leg, j) => {
    const { at, per, cut } = T.legs[j];
    // A card that sends the token on comes up on its space, while the token waits there.
    if (j > 0 && leg.by === "card") rows.push({ at: at - beatsOf(plan.q).pause * plan.pace + 40, kind: "card", space: leg.from, card: leg.card });
    if (!leg.steps) {
      rows.push({ at, kind: "stay", space: leg.from });
      return;
    }
    if (cut) {
      if (leg.salary) rows.push({ at: at + cut / 2, kind: "salary", space: 0, amount: leg.salary });
      return;
    }
    const last = j === plan.legs.length - 1;
    for (let i = 1; i <= leg.steps; i++) {
      const space = wrap(leg.from + leg.dir * i);
      const time = at + i * per;
      if (space === 0 && leg.salary && leg.dir === 1 && !(last && i === leg.steps)) rows.push({ at: time, kind: "salary", space, amount: leg.salary });
      else if (CITY_AT[space] && !(i === leg.steps && last)) rows.push({ at: time, kind: "pass", space });
    }
    if (last && leg.salary && leg.to === 0) rows.push({ at: at + leg.steps * per, kind: "salary", space: 0, amount: leg.salary });
  });
  return rows;
}

const cardTitle = (id?: string) => {
  const c = id ? [...JOURNEY_CARDS, ...POSTCARDS].find((x) => x.id === id) : undefined;
  return c ? tx(c.title) : t("journey");
};

/** A row's three letters on the split-flap tiles. */
const codeOf = (r: Row) => (r.kind === "pass" ? CODE[CITY_AT[r.space]!.id] : r.kind === "salary" ? "GO" : r.kind === "card" ? "JNY" : "---");

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const FLAP: Keyframe[] = [{ transform: "rotateX(-80deg)" }, { transform: "none" }];
/** Flip a row's tiles up: two flaps of 0.1 s through other letters, then its own. */
function flipRow(row: HTMLElement, still: boolean) {
  const tiles = Array.from(row.querySelectorAll<HTMLElement>(".tile"));
  const own = tiles.map((x) => x.dataset.ch ?? "");
  if (still) {
    tiles.forEach((x, i) => (x.textContent = own[i]));
    return;
  }
  [0, 100].forEach((d, k) =>
    window.setTimeout(() => {
      tiles.forEach((x, i) => {
        const c = own[i];
        x.textContent = k ? c : LETTERS[(LETTERS.indexOf(c) + 7 + i) % 26] ?? c;
        x.animate?.(FLAP, { duration: 100, easing: "cubic-bezier(0.16, 1, 0.3, 1)" });
      });
    }, d),
  );
}

export function Ride({
  plan,
  rig,
  kind,
  dice: look,
  mood,
  mode,
  urgent,
  onReady,
  onDone,
  scale = TOKEN_SCALE.phone,
  map,
}: {
  plan: RidePlan;
  rig: { current: Rig | null };
  /** The token's character (its team colour). */
  kind: number;
  /** The dice its team throws (diceLooks.ts). */
  dice?: DiceId;
  /** How big the token is drawn, as on the board (TOKEN_SCALE). */
  scale?: number;
  /** A phone's map at the size picked (ui/mapView.ts): the camera takes the view over from it and gives
   * it back over where the token landed. (The big screen's board always fits.) */
  map?: MapHand | null;
  /** How the token feels once it has landed (a bill, a new city…). */
  mood: Mood;
  mode: "fp" | "flat" | "tv";
  /** Something on a clock came up for this phone: cut the ride short. */
  urgent?: boolean;
  /** The decision window can come back (the ride's own clock: a skip brings it sooner). */
  onReady?: (key: number) => void;
  onDone: (key: number) => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const urgentRef = useRef(!!urgent);
  urgentRef.current = !!urgent;
  const cb = useRef({ onReady, onDone });
  cb.current = { onReady, onDone };
  const rows = useMemo(() => rowsOf(plan), [plan.key]);
  const last = plan.legs[plan.legs.length - 1];
  // (where the stamp comes down: Immigration's gate drops after it, wherever the token was sent from)
  const landAt = last.to;
  const land = CITY_AT[landAt];
  const group = land ? GROUPS.find((g) => g.id === land.group) : null;
  const still = reducedMotion();
  // (out of this phone's own hand: the drawn dice fly from where they were shaking, there from the first frame)
  const [handed] = useState(inHandLately);
  const phone = mode !== "tv";
  const dbl = plan.rolled ? doublesKind({ doubles: plan.doubles, jail: plan.fromJail, third: plan.third }) : null;

  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const $ = <T extends Element>(sel: string) => el.querySelector<T>(sel);
    // The token and everything over the board move by CSS transform alone: nothing is redrawn.
    const token = $<HTMLElement>(".ride-token")!;
    const ground = $<HTMLElement>(".ride-ground")!;
    const stamp = $<HTMLElement>(".ride-stamp");
    const ink = $<HTMLElement>(".ride-ink");
    const landEl = $<HTMLElement>(".ride-land")!;
    const gate = $<HTMLElement>(".ride-jail");
    const fade = $<HTMLElement>(".ride-fade")!;
    const diceBox = $<HTMLElement>(".ride-dice");
    const sum = $<HTMLElement>(".ride-dice .dice-sum");
    const pair = $<HTMLElement>(".ride-dice .dice3d");
    const dblEl = $<HTMLElement>(".ride-doubles");
    const board = $<HTMLElement>(".ride-board");
    const rowEls = Array.from(el.querySelectorAll<HTMLElement>(".ride-board .row"));
    const sky = el.parentElement?.querySelector<HTMLElement>(".ride-sky") ?? null;
    // (with the 3D board, what the camera looks into far off is the room the board sits in: its wall
    // and the window's glow on it, as its day has them now; styles.css .boardwrap.w3d .ride-sky)
    if (sky && stage.room) {
      sky.style.setProperty("--room-wall", stage.room.wall);
      sky.style.setProperty("--room-glow", stage.room.glow);
    }
    const wrapEl = el.parentElement;
    // (the camera moves the board's frame, not the drawing itself: a browser lays SVG text out again
    // whenever the drawing's own transform changes)
    const view = wrapEl?.querySelector<HTMLElement>(".board-view") ?? null;
    // (on the big screen the card over the middle of the board moves with the camera too)
    const camLayers = mode === "tv" ? Array.from(wrapEl?.querySelectorAll<HTMLElement>(".board-cam") ?? []) : [];
    // (how far the board leans back at rest, the whole of it showing: ui/Board.tsx boardLean)
    const lean = rig.current?.lean ?? 0;
    const T = plan.t;
    const startPerf = performance.now() + (plan.start - serverNow());
    // (when this screen will stamp the landing, on its own clock: every screen's should agree; the
    // flight to the city takes off from it, ridePlan.ts noteStamp)
    const landsAt = Date.now() + (plan.start + T.land - serverNow());
    noteStamp(plan.seat, plan.start + T.land, landsAt);
    el.dataset.land = String(Math.round(landsAt));
    const reduced = reducedMotion();
    // (with the 3D board a real stamp comes down beside the token and leaves its ink on the board:
    // world3d/stamp.ts. What it prints is painted now, the token still on its way, a moment after the
    // throw's own work)
    const painting = window.setTimeout(() => {
      const drawing = el.querySelector<SVGSVGElement>(".ride-ink svg");
      const painted = stage.room && drawing ? paintStamp(drawing, plan.key) : null;
      if (!painted) return;
      const [x, y] = xy(angleOf(landAt), TOKEN_R);
      stage.stamp = { key: plan.key, x, y, land: startPerf + T.land - shift, quiet: reduced, ...painted };
    }, 60);
    // Choose once so the camera doesn't switch paths as models finish loading.
    const ride3d = !reduced && plan.legs[0].steps > 0 && wrapEl?.classList.contains("w3d");
    /** How many spaces were walked before each stretch of the move. */
    const walkedBefore = plan.legs.map((_, j) => plan.legs.slice(0, j).reduce((a, l) => a + l.steps, 0));
    const turnMs = (360 / N) * 1000 / TURN.max;
    // Sizes are read once (and again if the screen turns), never inside a frame: a read after the
    // frame's writes would make the browser lay the page out again on the spot.
    // (the board's width as it shows: its frame's, the drawing inside it may be drawn bigger)
    const boardWidth = () => (view?.parentElement ?? rig.current?.svg)?.clientWidth || 1;
    // (`x`, `y`: where the board's square is in the picture, which fills a player's own screen: what is
    // drawn over the board is placed by the camera in the square, then moved over by as much)
    const box = { w: 0, h: 0, board: 1, x: 0, y: 0 };
    const readBox = () => {
      box.w = el.clientWidth;
      box.h = el.clientHeight;
      box.board = boardWidth();
      const pan = view?.parentElement;
      box.x = pan?.offsetLeft ?? 0;
      box.y = pan?.offsetTop ?? 0;
    };
    readBox();
    const sized = new ResizeObserver(readBox);
    sized.observe(el);
    // The map's view on a phone (ui/mapView.ts): the camera starts where the map is, at its zoom, and
    // comes back to the size picked over where the token landed, so neither end jumps.
    const hand = map ?? null;
    const begin = hand ? hand.release() : null;
    const Z = hand ? Math.max(1, hand.zoom) : 1;
    const z0 = begin ? begin.z : 1;
    const c0: [number, number] = begin ? [begin.cx, begin.cy] : [0, 0];
    // (a flat move's camera on a bigger map: its middle and zoom, easing along with the token)
    const flat = [c0[0], c0[1], z0];
    let snapFlat = false;
    let handed = false;
    const endAt = plan.jail ? 10 : landAt;
    // The token stood a little aside among the others on its space, and will again where it lands
    // (art/RoundBoard.tsx standing): it steps into the middle as the dice fall, and out of it in the end.
    const asideOf = (spot: { x: number; y: number; k: number } | undefined, at: number): [number, number, number] => {
      const [x, y] = xy(angleOf(at), TOKEN_R);
      return spot && Math.hypot(spot.x - x, spot.y - y) < 160 ? [spot.x - x, spot.y - y, spot.k - 1] : [0, 0, 0];
    };
    const mine = rig.current?.svg.querySelector<SVGGElement>(`[data-seat="${plan.seat}"]`)?.dataset;
    const from = asideOf(stage.stood.get(plan.seat), plan.legs[0].from);
    const to = asideOf(mine && { x: Number(mine.hx), y: Number(mine.hy), k: Number(mine.hk ?? 1) }, endAt);
    // (and as big as it stands there, `k` of one alone on its space. Into the middle by the frames that are
    // drawn, `into` ms of them: a throw is just when a slow screen draws none for a moment)
    let into = 0;
    const aside = (t: number): [number, number, number] => {
      const a = t >= T.walk ? 0 : reduced ? 1 : 1 - ease(clamp(Math.max(into / 450, 1 - (T.walk - t) / 200), 0, 1));
      const b = t < T.land ? 0 : reduced ? 1 : ease(clamp((t - T.land - 450) / Math.max(200, T.end - T.land - 450), 0, 1));
      return [from[0] * a + to[0] * b, from[1] * a + to[1] * b, from[2] * a + to[2] * b];
    };
    /** Where the map comes to rest looking at the token on ring position `at`, the board turned to `rot`. */
    const settle = (at: number, rot: number, z: number): [number, number] => {
      const [x, y] = onScreen(at, rot, lean);
      return hand ? hand.rest(x, y, z) : [x, y];
    };
    // (the camera may be down at the table, for a city's New Year: ui/Midnight.tsx. It comes along from there.)
    const was = stage.cam?.c ?? null;
    const low = !reduced && was && lean && Math.abs(was.tilt - lean) > 0.5 ? was : null;
    // (shown at once, as the map was: the first frame is a moment away)
    if (begin && rig.current) viewBoard(view ?? rig.current.svg, low ?? home(rig.current.rotation(), z0, c0[0], c0[1], lean), rig.current.rotation(), box.board);
    let shift = 0;
    let skipTo: number | null = null;
    let flatCut = mode !== "fp";
    let yaw: number | null = null;
    let vel = 0;
    let lastNow = 0;
    // The table's own angle as drawn; on a move the camera turns the drawing past it, as a whole.
    let drawn = NaN;
    let lastUp = NaN;
    let raf = 0;
    let over = false;
    let readied = false;
    const fired = new Set<string>();
    const once = (k: string, fn: () => void) => {
      if (fired.has(k)) return;
      fired.add(k);
      fn();
    };
    if (phone) holdShake(true);
    // How late this screen came in (a phone that got the throw a moment after it happened): the dice
    // that were already tumbling are where they'd be by now.
    diceBox?.style.setProperty("--late", `${Math.max(0, -(startPerf - performance.now()))}ms`);

    /** Turn toward `target` no faster than 60°/s, easing in and out, without overshooting. */
    const turnToward = (target: number, dt: number) => {
      if (yaw === null) return;
      // (in steps of its own, so a long frame doesn't take it past the token and back: art/turn.ts)
      const s = { at: yaw, vel };
      turnStep(s, target, dt, TURN.max, TURN.accel);
      yaw = s.at;
      vel = s.vel;
    };

    // A tap on the board skips: straight to the stamp (the camera cuts to the flat board), and a
    // second tap past it.
    const skip = () => {
      if (!phone || over) return;
      const t = performance.now() - startPerf + shift;
      if (t < T.land) {
        skipTo = T.land;
        flatCut = true;
        snapFlat = true;
      } else if (t < T.ready) skipTo = T.ready;
    };
    wrapEl?.addEventListener("pointerdown", skip);

    /** Give the table back as it rests: everything upright, and any turn still owed (a few degrees
     * the camera hadn't caught up, or Immigration across the board) left to the board, which turns no
     * faster than the ride did, or fades if it's far. Only a sliver is put right at once. */
    const giveBack = (r: Rig) => {
      const at = yaw ?? r.rotation();
      const goal = r.focusRotation();
      // (the drawing takes the angle the camera left it at, everything upright, and stands still)
      r.turn(Math.abs(goal - at) < 1.5 ? goal : at);
      viewBoard(view ?? r.svg, rest(r.rotation(), lean), r.rotation(), box.board);
      placeCamLayers(camLayers, rest(r.rotation(), lean), box.board);
      // (the map takes the view back at its size over where the token is, as the camera left it)
      if (hand && !handed) {
        handed = true;
        const [ex, ey] = settle(endAt, r.rotation(), Z);
        hand.adopt(Z, ex, ey);
      }
    };

    const finish = (r: Rig | null) => {
      if (over) return;
      over = true;
      if (stage.ride?.seat === plan.seat) stage.ride = null;
      if (stage.dice?.key === plan.key) stage.dice = null;
      if (r) giveBack(r);
      if (phone) holdShake(false);
      cb.current.onDone(plan.key);
    };

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const r = rig.current;
      if (!r) return;
      const dt = lastNow ? Math.min(0.05, (now - lastNow) / 1000) : 0;
      lastNow = now;
      into += dt * 1000;
      // (a frame's timestamp can come a few ms before the moment the ride starts)
      let t = Math.max(0, now - startPerf + shift);
      if (skipTo !== null) {
        if (t < skipTo) {
          shift += skipTo - t;
          t = skipTo;
        }
        skipTo = null;
      }
      if (urgentRef.current && t < T.ready && !fired.has("urgent")) {
        fired.add("urgent");
        shift += T.ready - t;
        t = T.ready;
        flatCut = true;
        snapFlat = true;
      }
      if (stage.stamp?.key === plan.key) stage.stamp.land = now - (t - T.land);
      if (yaw === null) yaw = r.rotation();
      if (Number.isNaN(drawn)) drawn = r.rotation();
      const cam = flatCut && mode === "fp" ? "flat" : mode;

      // The dice: tumbling from the throw (CSS), settled at T.dice, the number jumping out. On the
      // way in they go to the corner, out of the camera's way.
      let diceGo: number | null = null;
      if (plan.rolled && diceBox) {
        // (with the 3D board the dice are real ones thrown onto it, world3d/dice.ts: it's told the throw
        // and how long ago; the drawn pair is then the corner's readout, once they've landed)
        // (a computer's are down sooner: the same throw, run quicker)
        const run = BEAT.dice / T.dice;
        stage.dice = { key: plan.key, values: plan.dice, t: t * run, seat: plan.seat, knock: dbl && t >= T.dice + 80 ? t - T.dice - 80 : null };
        if (t >= T.dice) once("sum", () => sfx.result());
        // Doubles: the dice knock together and light up, and the call pops up (ui/Doubles.tsx).
        if (dbl && dblEl && t >= T.dice + 80)
          once("dbl", () => {
            dblEl.classList.add("on");
            diceBox.querySelector(".dice3d")?.classList.add("knock");
            sfx.doubles();
            if (phone) buzz(BUZZ.doubles);
          });
        if (t * run > 340 && t * run < 340 + 200) once("c1", () => sfx.clack());
        if (t * run > 540 && t * run < 540 + 200) once("c2", () => sfx.clack());
        const pop = t < T.dice ? 0 : clamp((t - T.dice) / 220, 0, 1);
        if (sum) {
          sum.style.opacity = pop ? "1" : "0";
          sum.style.transform = `scale(${(reduced ? 1 : lerp(0.55, 1, back(pop))).toFixed(3)})`;
        }
        // (how far to the corner: where they are is set once the camera is, below)
        diceGo = cam === "fp" || (cam === "tv" && plan.legs[0].steps) ? ease(clamp((t - T.dice) / Math.max(1, T.walk - T.dice), 0, 1)) : 0;
      }

      // Where the token is: `pos` eased space by space, `lin` even (for the camera to follow), and
      // `foot` where a traveler on foot is, the 3D board's: one stride for the whole walk (ridePlan.ts).
      let pos = plan.legs[0].from;
      let lin = pos;
      let foot: number | null = null;
      let hop = 0;
      let squash = 0;
      let quiet = 0;
      for (let j = 0; j < plan.legs.length; j++) {
        const leg = plan.legs[j];
        const L = T.legs[j];
        if (t < L.at) break;
        if (!leg.steps) {
          pos = lin = leg.from;
          hop = reduced ? 0 : Math.sin(Math.PI * clamp((t - L.at) / L.per, 0, 1));
          continue;
        }
        if (L.cut) {
          // A far card move: a quick fade, and the token is there.
          const p = (t - L.at) / L.cut;
          pos = lin = p < 0.5 ? leg.from : leg.to;
          fade.style.opacity = p < 1 ? (1 - Math.abs(2 * p - 1)).toFixed(3) : "0";
          if (p >= 0.5)
            once(`cut${j}`, () => {
              if (yaw !== null && cam === "fp") {
                yaw = near(yaw, anchorRot(leg.to));
                vel = 0;
              }
            });
          continue;
        }
        const k = Math.min(leg.steps, (t - L.at) / L.per);
        const i = Math.floor(k);
        // Each space the token comes down on gives under it, with a tick (one passed while the ride
        // skipped ahead, or this screen joined late, doesn't); the last of the move gives deeper.
        for (let s = 1; s <= i; s++)
          once(`s${j}-${s}`, () => {
            if (t - (L.at + s * L.per) > 250) return;
            if (!reduced) pressSpace(r.svg, (((leg.from + leg.dir * s) % BOARD.length) + BOARD.length) % BOARD.length, j === plan.legs.length - 1 && s === leg.steps);
            // (the spaces of a card's move go on up from where the dice's left off)
            if (!quiet++) sfx.step(walkedBefore[j] + s, j === plan.legs.length - 1 && s === leg.steps);
          });
        if (k >= leg.steps) {
          pos = lin = leg.from + leg.dir * leg.steps;
          continue;
        }
        lin = leg.from + leg.dir * k;
        pos = reduced ? leg.from + leg.dir * i : leg.from + leg.dir * (i + ease(k - i));
        if (!reduced) foot = leg.from + leg.dir * stride(k, leg.steps);
        hop = reduced ? 0 : Math.sin(Math.PI * (k - i));
        break;
      }
      // Behind Immigration's gate the token goes where it's sent.
      if (plan.jail && t >= T.ready) pos = lin = 10;

      // The departures board: each row flips up as the token gets there.
      for (let n = 0; n < rows.length; n++) {
        if (t < rows[n].at) break;
        const row = rowEls[n];
        if (row && !row.classList.contains("on")) {
          row.classList.add("on");
          board?.classList.add("shown");
          flipRow(row, reduced);
          sfx.flap();
          const shown = rowEls.filter((x) => x.classList.contains("on") && !x.classList.contains("old"));
          if (shown.length > 4) shown[0].classList.add("old");
          const kind = rows[n].kind;
          // (on a phone the salary's coins fly into its wallet once the move is over: ui/Moments.tsx)
          if (kind === "salary" && !phone) sfx.coin();
          if (kind === "card") {
            sfx.card();
            if (phone) buzz(BUZZ.card);
          }
        }
      }

      // Landing: the stamp comes down (80 ms), holds (120 ms), lifts and leaves its ink (placed below).
      if (t >= T.land) {
        once("land", () => {
          el.classList.add("landed");
          landEl.classList.add("on");
          board?.classList.add("gone");
          // (heard as the stamp touches the page, not as it starts down: the sound is booked for then)
          sfx.stamp(reduced ? 0 : Math.max(0, T.land + BEAT.touch - t) / 1000);
        });
        // (and felt then: with the camera's knock at its deepest, ui/rideCam.ts)
        if (phone && (reduced || t >= T.land + BEAT.touch)) once("touch", () => buzz(BUZZ.land));
        squash = reduced ? 0 : Math.max(0, 1 - (t - T.land) / 120);
      }
      if (plan.jail && t >= T.land + 350)
        once("gate", () => {
          gate?.classList.add("on");
          sfx.jail();
          if (phone) buzz(BUZZ.jail);
        });
      if (t >= T.ready + 150) landEl.classList.add("off");

      // The camera.
      const shot = ride3d && cam !== "flat" && t >= T.walk
        ? shotAt(plan, t, lin, turnMs, cam === "tv")
        : undefined;
      let c: Cam;
      if (cam === "fp") {
        if (shot) yaw = near(yaw, anchorRot(shot.turn));
        if (t < T.dice) {
          turnToward(near(yaw, anchorRot(plan.legs[0].from)), dt);
          c = home(yaw, z0, c0[0], c0[1], lean);
        } else if (t < T.walk) {
          once("push", () => {
            yaw = near(yaw!, anchorRot(plan.legs[0].from));
            vel = 0;
            sfx.whoosh(1);
          });
          c = mix(home(yaw, z0, c0[0], c0[1], lean), ridePose(yaw), ease((t - T.dice) / Math.max(1, T.walk - T.dice)));
        } else if (t < T.ready) {
          if (!shot) turnToward(near(yaw, anchorRot(lin)), dt);
          c = ridePose(yaw, shot);
        } else {
          // (pulling out never turns: the table stays where the token landed; it's drawn at that angle
          // now, everything on it upright, while the camera is still close)
          vel = 0;
          once("settle", () => {
            r.turn(yaw!);
            drawn = yaw!;
          });
          const [ex, ey] = settle(pos, yaw, Z);
          c = mix(ridePose(yaw, shot), home(yaw, Z, ex, ey, lean), ease(clamp((t - T.ready) / (T.end - T.ready), 0, 1)));
        }
      } else if (cam === "tv" && plan.legs[0].steps && !reduced) {
        if (t < T.dice) c = rest(yaw, lean);
        else if (t < T.walk) c = mix(rest(yaw, lean), tvPose(plan.legs[0].from, yaw, lean), ease((t - T.dice) / Math.max(1, T.walk - T.dice)));
        else {
          const close = tvPose(shot?.look ?? lin, yaw, lean, shot);
          c = t < T.ready ? close : mix(close, rest(yaw, lean), ease(clamp((t - T.ready) / (T.end - T.ready), 0, 1)));
        }
      } else if (hand) {
        // Flat, on a phone's bigger map: the view goes along with the token as it walks (with reduced
        // motion it holds still, and is over where the token landed once it's there).
        const landed = t >= T.land;
        const gz = reduced && !landed ? z0 : Z;
        const [gx, gy] = reduced ? (landed ? settle(pos, yaw, gz) : c0) : t >= T.walk || landed ? settle(lin, yaw, gz) : c0;
        const k = reduced || snapFlat ? 1 : 1 - Math.exp(-dt / 0.2);
        snapFlat = false;
        flat[0] += (gx - flat[0]) * k;
        flat[1] += (gy - flat[1]) * k;
        flat[2] += (gz - flat[2]) * k;
        c = home(yaw, flat[2], flat[0], flat[1], lean);
      } else c = rest(yaw, lean);
      if (low && into < COME_ALONG) c = mix(low, c, ease(into / COME_ALONG));
      const size = box.board;
      // Post-projection: three CSS pixels at every zoom, tilt and pixel ratio.
      if (shot?.down) c.my = shot.down * 1000 / size;
      viewBoard(view ?? r.svg, c, drawn, size);
      if (camLayers.length) placeCamLayers(camLayers, c, size);
      // Close behind the token the camera sees a few spaces either side: the names there stand up as
      // the table turns under them (the rest turn with the table until the camera pulls out).
      if (c.fade > 0.02 && c.rot !== lastUp && Math.abs(c.rot - drawn) > 0.01) {
        lastUp = c.rot;
        r.upright(c.rot, NEAR);
      }
      if (sky) {
        const o = c.fade.toFixed(3);
        if (sky.style.opacity !== o) sky.style.opacity = o;
      }

      // The token, standing upright where its space is on screen.
      const [bx, by] = xy(angleOf(pos), TOKEN_R);
      if (foot === null || (plan.jail && t >= T.ready)) stage.ride = { seat: plan.seat, x: bx, y: by };
      else {
        const [fx, fy] = xy(angleOf(foot), TOKEN_R);
        stage.ride = { seat: plan.seat, x: fx, y: fy };
      }
      const [ox, oy, ok] = aside(t);
      const pt = project(bx + ox, by + oy, c, size);
      pt.x += box.x;
      pt.y += box.y;
      const sc = pt.s * scale * (1 + ok);
      // The dice's box. Drawn dice: in the middle, then to the corner on the way in. Real dice (the 3D
      // board has thrown them, world3d/dice.ts): the drawn pair stays away, and the sum pops just over
      // the real ones and stays with them, kept inside the frame when the camera leaves them behind.
      if (diceGo !== null && diceBox) {
        const W = box.w;
        const H = box.h;
        const real = stage.diceAt?.key === plan.key ? stage.diceAt : null;
        let x: number;
        let y: number;
        let k = 1;
        if (real) {
          const d = project(real.x, real.y, c, size);
          d.x += box.x;
          d.y += box.y;
          // (the sum sits over the pair in the box: the box's middle is that far under where the sum goes)
          const under = cam === "tv" ? 36 : 24;
          x = clamp(d.x, 34, W - 34);
          y = clamp(d.y - d.s * 80 - 18, 26, H - 64) + under;
        } else {
          // (clear of the board's rounded corner: the big screen's dice are bigger, and were cut off by it)
          // (on the big screen over the board, clear of what's written beside it)
          x = cam === "tv" ? lerp(box.x + box.board / 2, box.x + box.board - 84, diceGo) : lerp(W / 2, W - 52, diceGo);
          y = lerp(H / 2, H - (cam === "tv" ? 88 : 58), diceGo);
          k = lerp(1, 0.6, diceGo);
        }
        diceBox.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%) scale(${k.toFixed(3)})`;
        // (the real dice's sum floats over the board, and the stamp may come down right where it is: it
        // has said its piece by the walk's last steps, and is gone as the token lands. The drawn pair
        // waits in its corner, clear of the stamp, and goes after the landing.)
        const goes = real ? Math.max(T.dice + 250, T.land - 200) : T.land;
        diceBox.style.opacity = t < goes ? "1" : String(Math.max(0, 1 - (t - goes) / 200));
        if (pair) pair.style.opacity = real ? "0" : t >= T.dice ? "1" : "";
      }
      const at = `translate(${(pt.x - 60).toFixed(1)}px, ${(pt.y - 70).toFixed(1)}px) scale(${sc.toFixed(4)})`;
      // (up off the board on a hop; squashed onto its feet, 40 below its middle, on the landing)
      token.style.transform =
        squash > 0
          ? `${at} translate(0, 40px) scale(${(1 + 0.12 * squash).toFixed(3)}, ${(1 - 0.14 * squash).toFixed(3)}) translate(0, -40px)`
          : `${at} translate(0, ${(-30 * hop).toFixed(1)}px)`;
      ground.style.transform = `${at} translate(0, 42px) scale(${(1 - 0.35 * hop).toFixed(3)}) translate(0, -42px)`;
      // The stamp and its ink, beside the token on the inner band: placed once, as the token lands (the
      // camera holds still until the window comes back), and played by the browser's own animation.
      // (Each has words drawn in an SVG: moved by script frame after frame, the browser would lay them
      // out again every time.)
      if ((ink || stamp) && t >= T.land)
        once("stamped", () => {
          if (realStamp(plan.key)) return;
          const [ix, iy] = xy(angleOf(landAt), INK_R);
          const ip = project(ix, iy, c, size);
          ip.x += box.x;
          ip.y += box.y;
          const is = ip.s * 0.62;
          const at = `translate(${(ip.x - 60).toFixed(1)}px, ${(ip.y - 60).toFixed(1)}px)`;
          if (ink) {
            ink.style.transform = `${at} scale(${is.toFixed(4)})`;
            ink.classList.add("on");
          }
          if (stamp && !reduced && t < T.land + 350)
            stamp.animate?.(
              [
                { transform: `${at} translate(0px, -46px) scale(${(is * 1.35).toFixed(4)})`, opacity: 1, easing: "cubic-bezier(0.22, 0.61, 0.36, 1)" },
                { transform: `${at} scale(${is.toFixed(4)})`, opacity: 1, offset: BEAT.touch / BEAT.stamp },
                { transform: `${at} scale(${is.toFixed(4)})`, opacity: 1, offset: (BEAT.touch + 120) / BEAT.stamp },
                { transform: `${at} translate(0px, -50px) scale(${(is * 1.2).toFixed(4)})`, opacity: 0 },
              ],
              { duration: BEAT.stamp, delay: Math.min(0, T.land - t), fill: "forwards" },
            );
        });

      if (t >= T.ready && !readied) {
        readied = true;
        el.classList.add("leaving");
        cb.current.onReady?.(plan.key);
      }
      if (t >= T.end) {
        cancelAnimationFrame(raf);
        finish(r);
      }
    };
    // (the 3D board's traveler is the ride's from this moment. The board already has the token on the
    // space it's going to, and the 3D layer's next frame comes before the ride's first: without this
    // the traveler set off straight across the board for a frame, and was pulled back)
    if (!stage.ride || stage.ride.seat !== plan.seat) {
      const [sx, sy] = xy(angleOf(plan.legs[0].from), TOKEN_R);
      stage.ride = { seat: plan.seat, x: sx, y: sy };
    }
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(painting);
      sized.disconnect();
      if (stage.ride?.seat === plan.seat) stage.ride = null;
      if (stage.dice?.key === plan.key) stage.dice = null;
      wrapEl?.removeEventListener("pointerdown", skip);
      if (phone) holdShake(false);
      const r = rig.current;
      // Cut off (a new throw, the page leaving): the table back as it rests, and the map its view.
      if (!over && r) giveBack(r);
      if (hand && !handed) {
        handed = true;
        hand.adopt(z0, c0[0], c0[1]);
      }
    };
  }, [plan.key]);

  const lang = getLang();
  return (
    <div class={`ride mode-${mode}${plan.jail ? " jailed" : ""}`} ref={root} aria-hidden="true">
      {phone && (
        <ol class="ride-board">
          <li class="ride-board-head">{t("rideVia")}</li>
          {rows.map((r, i) => (
            <li key={i} class={`row ${r.kind}`}>
              {r.kind === "pass" || r.kind === "salary" ? (
                <span class="tiles">
                  {codeOf(r)
                    .split("")
                    .map((ch, k) => (
                      <span key={k} class="tile" data-ch={ch}>
                        {ch}
                      </span>
                    ))}
                </span>
              ) : null}
              <span class="row-name">
                {r.kind === "pass"
                  ? tx(CITY_AT[r.space]!.name)
                  : r.kind === "salary"
                    ? t("ridePassGo", { amount: money(r.amount ?? 0) })
                    : r.kind === "card"
                      ? `${t("journey")}${lang === "zh" ? "：" : ": "}${cardTitle(r.card)}`
                      : t("rideStay")}
              </span>
            </li>
          ))}
        </ol>
      )}
      <div class="ride-ink">
        <svg viewBox="-60 -60 120 120" width="120" height="120" overflow="visible">
          <LandStamp at={landAt} />
        </svg>
      </div>
      <div class="ride-ground">
        <svg viewBox="0 0 120 120" width="120" height="120" overflow="visible">
          <ellipse class="ride-shadow" cx="60" cy="112" rx="34" ry="9" />
        </svg>
      </div>
      <div class="ride-token">
        <svg viewBox="0 0 120 120" width="120" height="120" overflow="visible">
          <g class="ride-body">
            <g class="before">
              <CharacterArt kind={kind} mood="happy" />
            </g>
            <g class="after">
              <CharacterArt kind={kind} mood={mood} />
            </g>
          </g>
        </svg>
      </div>
      <div class="ride-stamp">
        <svg viewBox="-60 -60 120 120" width="120" height="120" overflow="visible">
          <LandStamp at={landAt} />
        </svg>
      </div>
      {dbl && (
        <div class={`ride-doubles${mode === "tv" ? " big" : ""}`}>
          <DoublesCall kind={dbl} />
        </div>
      )}
      {plan.rolled && (
        <div class={`ride-dice${still ? " still" : ""}${handed ? " handed" : ""}`}>
          <p class="dice-sum num">
            {plan.thrown}
            {plan.banned && <small>{t("banShort")}</small>}
          </p>
          <Dice dice={plan.dice} seed={plan.key} size={mode === "tv" ? 64 : 40} look={look} />
        </div>
      )}
      <div class="ride-land" style={group ? { "--group": group.color } : undefined}>
        <b>{land ? tx(land.name) : spaceName(landAt)}</b>
        {land && <small>{lang === "zh" ? land.name.en : land.name.zh}</small>}
      </div>
      {plan.jail && (
        <div class="ride-jail">
          <svg viewBox="0 0 120 120" class="bars">
            {[14, 38, 62, 86, 110].map((x) => (
              <rect key={x} x={x - 4} y="0" width="8" height="120" rx="4" />
            ))}
            <rect x="0" y="16" width="120" height="8" rx="4" />
          </svg>
          <b>{t("sentToImmigration")}</b>
        </div>
      )}
      <div class="ride-fade" />
      {phone && <p class="ride-skip">{t("rideSkip")}</p>}
    </div>
  );
}
