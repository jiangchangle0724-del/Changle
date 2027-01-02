// The round board: 40 spaces on a turntable around the route map, a nod to changle.ca's Lazy Susan.
// The table turns a space to the place it's asked for (`focus` to `focusAt`): on the big screen the
// team on turn comes to the bottom, on a phone its own token to 9 o'clock, where its first-person
// camera pushes in. It never turns faster than 60 degrees a second; a bigger turn is a quick fade
// instead. Labels, markers and tokens stay upright while it turns. A move (ui/Ride.tsx) drives the
// table through `rig`: it turns it, moves a camera over it and leans it back.
import type { ComponentChildren } from "preact";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { BOARD, CITY_AT, GROUPS, type WorldId } from "../../engine";
import { perSpace } from "../../room/beats";
import { CHARACTERS, CharacterArt, type Mood } from "./characters";
import { bringAll } from "./flat";
import { CityGlyph, SpaceGlyph } from "./icons";
import { RouteMap, placeOf, type Flight, type Held } from "./RouteMap";
import { MapLife } from "./MapLife";
import { shapePath } from "./shapes";
import { CODE_PATH, NEWS_PATH, OWNER_PATH, ZH_PATH } from "./boardType";
import { turnStep } from "./turn";
import { Up, standOf, standTf } from "./up";
import { file, served } from "../base";
import { savingData } from "../device";
import { lineAt } from "../stride";
import { stage } from "../ui/stage3d";
import type { Shell } from "../world3d/year";

export interface SpaceMark {
  /** Owner's team colour and letter. */
  owner?: { color: string; letter: string } | null;
  houses?: number;
  mortgaged?: boolean;
  /** Travel news changing this city for now: a short tag (×2, ½, +$20, −25%). */
  news?: string;
}

/** A moment on the board for a second or two (ui/Board.tsx): a city sold at auction, a team gone broke. */
export interface BoardFx {
  id: number;
  kind: "sold" | "broke";
  /** The space it stamps. */
  at: number;
  /** The stamp's word, and its ink (the team's colour). */
  label: string;
  color: string;
}

/** A world event as it comes (ui/Board.tsx): its effect plays over the map, or on the city it strikes. */
export interface WorldFx {
  id: number;
  kind: WorldId;
  at?: number;
}

/** A world event in force that struck a city (a meteor's crater, a city locked down): its tag on the space. */
export interface WorldMark {
  id: WorldId;
  at: number;
  tag: string;
}

export interface TokenMark {
  seat: number;
  at: number;
  /** Character index (= team colour index). */
  kind: number;
  mood?: Mood;
  /** The team's colour and letter, worn beside the token when it shares its space. */
  badge?: { color: string; letter: string };
}

/** What a first-person move needs to drive the table (ui/Ride.tsx). */
export interface Rig {
  svg: SVGSVGElement;
  /** Turn the table to this angle (degrees), labels and tokens staying upright: all of them, or
   * only those within `span` degrees of the screen angle `at` (what a close camera can see). */
  turn(deg: number, near?: { at: number; span: number }): void;
  /** Stand up only the labels and tokens near `at` for a table seen at `deg`, leaving the table's
   * own angle as it is (a move turns the drawing as a whole, on the compositor: ui/Ride.tsx). */
  upright(deg: number, near: { at: number; span: number }): void;
  /** The table's angle now (as drawn), and where it rests for this turn. */
  rotation(): number;
  focusRotation(): number;
  /** How far the board leans back at rest (degrees: 0, flat; ui/Board.tsx boardLean). */
  lean: number;
}

const RO = 490;
const RB = 460;
const RI = 342;
const RL = 428;
const RM = 389;
const RH = 358;
const RT = 294;
/** Where the buildings stand on a city's space: just inside its owner's mark; and how big they're drawn. */
export const RBLD = 350;
const BLD_K = 1.5;
/** Travel news tags sit on the inner edge of the ring. */
const RN = 330;
const RMAP = 320;
const STEP = 360 / BOARD.length;

/** A city's space, printed in a wash of its region's colour over the board's navy (`k` of it, mixed as
 * light mixes, which keeps the colour warm rather than muddy): the city cards' colours round the ring.
 * The airport codes on them stay at 4.4:1 or more against it. */
export function tint(color: string, k = 0.2, base = "#1c2238"): string {
  const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const lin = (v: number) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
  const srgb = (v: number) => (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055);
  const a = rgb(color);
  const b = rgb(base);
  return `#${a.map((x, i) => Math.round(255 * srgb(lin(b[i]) + (lin(x) - lin(b[i])) * k)).toString(16).padStart(2, "0")).join("")}`;
}
const TINT: Record<number, string> = Object.fromEntries(GROUPS.map((g) => [g.id, tint(g.color)]));

/** Angle of a space, degrees clockwise from 12 o'clock; Departure sits at the bottom. */
export const angleOf = (at: number) => 180 + at * STEP;
export const xy = (deg: number, r: number): [number, number] => [r * Math.sin((deg * Math.PI) / 180), -r * Math.cos((deg * Math.PI) / 180)];
/** Where the tokens stand: just inside the ring of spaces. */
export const TOKEN_R = RT;

/** How big a token is drawn (board units per unit of its drawing): on a phone or a laptop, and on the big
 * screen, whose board is twice as wide. The drawing is 120 across and stands on (60, 70). */
export const TOKEN_SCALE = { phone: 0.88, tv: 0.78 };
const ART_X = 60;
const ART_Y = 70;
/** How wide the characters are drawn, of their 120. */
const ART_W = 92;
/** How big the 3D board's toys are beside these (world3d/main.ts): they stand on the same spots. */
export const TOY_SCALE = { phone: 0.92, tv: 1.17 };

export interface Slot {
  /** Degrees round the ring from the space's middle. */
  fan: number;
  /** How far from the board's middle. */
  ring: number;
  /** How much smaller than a token on its own. */
  k: number;
}

/** How the teams on one space stand, by how many they are: how big (of one alone), and where each is, in
 * widths of a toy that big: along the ring from the space's middle, and in from the ring. Two one behind the
 * other, both in line with their space; more in two rows, as for a photograph. */
const GROUP: { k: number; at: [number, number][] }[] = [
  { k: 1, at: [[0, 0]] },
  { k: 0.88, at: [[0, 0], [0, 1.25]] },
  { k: 0.76, at: [[-0.47, 0], [0.47, 0.1], [0, 1.3]] },
  { k: 0.72, at: [[-0.5, 0], [0.5, 0.1], [-0.5, 1.3], [0.5, 1.4]] },
  { k: 0.68, at: [[-1, 0], [0, 0], [1, 0], [-0.5, 1.2], [0.5, 1.2]] },
  { k: 0.66, at: [[-1.05, 0], [0, 0], [1.05, 0], [-1.05, 1.35], [0, 1.35], [1.05, 1.35]] },
];

/**
 * Where each of `n` tokens on one space stands, `scale` being how big they are (up to six: every team on one
 * city, as every game begins). From wherever the table is seen each face shows (tests/slots.test.ts), and as
 * few as it takes stray from their own space. The big screen's toys are big for its board: they shrink a
 * little more.
 */
export function slots(n: number, scale: number): Slot[] {
  const group = GROUP[Math.max(1, Math.min(n, GROUP.length)) - 1];
  const k = n <= 1 ? 1 : group.k * Math.sqrt(Math.min(1, TOY_SCALE.phone / scale));
  const w = ART_W * scale * k;
  return group.at.map(([along, inward]) => {
    const ring = Math.max(ROOM.inner, RT - inward * w);
    return { fan: ((along * w) / ring) * (180 / Math.PI), ring, k };
  });
}

/** How near two of them may stand (of a toy's width), and how far aside one steps for that (board units):
 * along the ring no further than the edge of its own space, and inward as far as the islands' tray. */
const ROOM = { near: 1.08, aside: 24, inner: 205 };

export interface Spot extends Slot {
  /** The space it stands on. */
  at: number;
  x: number;
  y: number;
}

/** The shortest way round the board from one space to another, in spaces (back: negative). */
const shortWay = (d: number) => {
  const k = ((d % BOARD.length) + BOARD.length) % BOARD.length;
  return k > BOARD.length / 2 ? k - BOARD.length : k;
};

/**
 * Who takes which of their space's places (`to`; a place for each of `seats`): together they step as little as
 * can be from where they stood (`was`), so nobody changes sides as one of them leaves or another comes. A
 * newcomer takes what's left, on the side it walks in from.
 */
function placesOf(at: number, seats: readonly number[], to: readonly [number, number][], was?: ReadonlyMap<number, Spot>): number[] {
  const all = seats.map((_, i) => i);
  if (!was || seats.length < 2) return all;
  const price = seats.map((seat) => {
    const w = was.get(seat);
    if (!w) return to.map(() => 0);
    const [x, y] = w.at === at ? [w.x, w.y] : xy(angleOf(at) - STEP * Math.sign(shortWay(at - w.at)), RT);
    return to.map(([tx, ty]) => ((tx - x) ** 2 + (ty - y) ** 2) * (w.at === at ? 1 : 0.1));
  });
  let least = Infinity;
  let best = all;
  const take = (taken: number[], cost: number) => {
    if (cost >= least) return;
    if (taken.length < seats.length) return all.forEach((i) => !taken.includes(i) && take([...taken, i], cost + price[taken.length][i]));
    least = cost;
    best = taken;
  };
  take([], 0);
  return best;
}

/**
 * Where everybody stands: each on its own space (`slots`), and, where another team stands close by on the next
 * one, a little aside from it, so that neither hides the other. The same places for the same spaces, whatever
 * went before; which of a space's places each team has goes by where it stood till now (`was`).
 */
export function standing(list: readonly { seat: number; at: number }[], scale: number, was?: ReadonlyMap<number, Spot>): Map<number, Spot> {
  const bySpace = new Map<number, number[]>();
  for (const t of list) bySpace.set(t.at, [...(bySpace.get(t.at) ?? []), t.seat]);
  const all = [...bySpace].flatMap(([at, seats]) => {
    const spots = slots(seats.length, scale);
    const has = placesOf(at, seats, spots.map((s) => xy(angleOf(at) + s.fan, s.ring)), was);
    return spots.map((s, i) => {
      const a = ((angleOf(at) + s.fan) * Math.PI) / 180;
      return { seat: seats[has.indexOf(i)], at, k: s.k, a, home: { a, r: s.ring }, r: s.ring };
    });
  });
  const xyOf = (o: { a: number; r: number }): [number, number] => [o.r * Math.sin(o.a), -o.r * Math.cos(o.a)];
  for (let round = 0; round < 40; round++) {
    let moved = 0;
    for (const [i, p] of all.entries())
      for (const q of all.slice(i + 1)) {
        const [px, py] = xyOf(p);
        const [qx, qy] = xyOf(q);
        const want = ROOM.near * ART_W * scale * ((p.k + q.k) / 2);
        const d = Math.hypot(qx - px, qy - py) || 1;
        if (d >= want) continue;
        const by = (want - d) / 2;
        moved += by;
        // (each steps back along the line between them, and the second a little inward as well: of three in a
        // row the middle one has nowhere else to go)
        for (const [o, s, inward] of [[p, -1, 0.15], [q, 1, 0.45]] as const) {
          const [x, y] = xyOf(o);
          const nx = x + (s * by * (qx - px)) / d - by * inward * Math.sin(o.a);
          const ny = y + (s * by * (qy - py)) / d + by * inward * Math.cos(o.a);
          o.r = Math.max(ROOM.inner, Math.min(RT, Math.hypot(nx, ny)));
          const turn = Math.atan2(nx, -ny) - o.home.a;
          const most = ROOM.aside / RT;
          o.a = o.home.a + Math.max(-most, Math.min(most, Math.atan2(Math.sin(turn), Math.cos(turn))));
        }
      }
    if (moved < 0.5) break;
  }
  return new Map(
    all.map((o) => {
      const [x, y] = xyOf(o);
      const fan = ((((o.a * 180) / Math.PI - angleOf(o.at)) % 360) + 540) % 360 - 180;
      return [o.seat, { at: o.at, x, y, fan, ring: o.r, k: o.k }];
    }),
  );
}

function wedge(at: number, ro = RO) {
  const a0 = angleOf(at) - STEP / 2;
  const a1 = angleOf(at) + STEP / 2;
  const [x0, y0] = xy(a0, ro);
  const [x1, y1] = xy(a1, ro);
  const [x2, y2] = xy(a1, RI);
  const [x3, y3] = xy(a0, RI);
  return `M${x0} ${y0}A${ro} ${ro} 0 0 1 ${x1} ${y1}L${x2} ${y2}A${RI} ${RI} 0 0 0 ${x3} ${y3}Z`;
}

function band(at: number) {
  const a0 = angleOf(at) - STEP / 2;
  const a1 = angleOf(at) + STEP / 2;
  const [x0, y0] = xy(a0, RO);
  const [x1, y1] = xy(a1, RO);
  const [x2, y2] = xy(a1, RB);
  const [x3, y3] = xy(a0, RB);
  return `M${x0} ${y0}A${RO} ${RO} 0 0 1 ${x1} ${y1}L${x2} ${y2}A${RB} ${RB} 0 0 0 ${x3} ${y3}Z`;
}

const CORNER: Record<string, string> = { go: "go", immigration: "immigration", lounge: "lounge", expired: "expired" };

function glyphName(at: number): string {
  const sp = BOARD[at];
  if (sp.k === "tax" || sp.k === "service") return sp.id;
  return sp.k;
}

/**
 * The buildings on a city, standing up like the tokens (upright while the table turns), drawn as little
 * models with a front, a side in shade and a roof: one to four green houses side by side, or a hotel
 * of three floors with lit windows and a sign on its roof carrying the city's own picture (the
 * pyramid, the gondola, the die…). A new one comes up out of the ground (art.css b-rise): the board
 * opens under it, it shoots up out of the hole (cut off at the ground, `rb-above`), overshoots and
 * lands on its foot with a squash, and the ground it broke flies up round it in dust and clods. A
 * hotel's ground floor comes up so, and each floor above drops onto the one under it. A building sold
 * sinks back into the ground (`gone`).
 * (`from`: how many stood there before the latest one was built, so the ones from there on are new
 * and rise, one after another; n itself when nothing is new. Each animated part is a group of its
 * own inside the one placing it: a CSS animation's transform would replace a transform attribute.)
 */
function Buildings({ at, n, from, rot, stand, gone }: { at: number; n: number; from: number; rot: number; stand: number; gone?: Gone }) {
  const [x, y] = xy(angleOf(at), RBLD);
  // (centred on their spot rather than standing on it: upright, they reach as far out of the ring as in)
  return (
    <Up x={x} y={y} rot={rot} stand={stand}>
      {gone && <Sold key={gone.key} at={at} was={gone.was} n={gone.n} />}
      {n > 0 && <Built at={at} n={n} from={from} />}
    </Up>
  );
}

/** What was sold off a city a moment ago (it sinks), and what stood there before. */
/** What comes in on the board is at rest by then (ms: art.css): a chip put down and its sparks, a building up, or sold. */
const REST = { chip: 2500, built: 7000 };
export interface Gone {
  was: number;
  n: number;
  key: number;
}

/** An owner's chip on a city: the team's colour and letter. */
interface Chip {
  color: string;
  letter: string;
}

/** A chip that changed hands a moment ago (it turns over to the new owner), or went back to the bank (it
 * flies into the middle): the one it was, its place among those that went together (`i`), how long it
 * waits first (`wait`, s: a team gone broke, until its token has fallen), and when (performance.now()). */
interface Moved extends Chip {
  key: number;
  i: number;
  wait: number;
  t: number;
}

/** A team gone broke: its token tips over where it stood and fades, from `start` (performance.now() ms:
 * once its move's token is down, ui/Board.tsx), its cities going after it. */
export interface Fallen {
  key: number;
  seat: number;
  at: number;
  /** Character index (= team colour index). */
  kind: number;
  start: number;
}
/** How long after a team's token starts to fall its cities go (s: once it's down, art.css token-fall). */
const BROKE_GO = 0.75;

const houseGap = (n: number) => Math.min(12.4, 40 / n);
const houseX = (i: number, n: number) => ((i - (n - 1) / 2) * houseGap(n)).toFixed(1);

function House() {
  return (
    <>
      <path class="b-side" d="M5 0V-9l3.5-2.6V-2.6z" />
      <rect class="b-front" x="-5" y="-9" width="10" height="9" />
      <path class="b-roof-side" d="M0-15l3.5-2.6 8.6 6.4-3.5 2.6z" />
      <path class="b-roof" d="M-6.6-8.6L0-15l6.6 6.4z" />
      <rect class="b-door" x="-1.6" y="-5" width="3.2" height="5" rx="0.6" />
    </>
  );
}

function Floor() {
  return (
    <>
      <path class="b-side" d="M7.5 0V-8.5l4-3V-3z" />
      <rect class="b-front" x="-7.5" y="-8.5" width="15" height="8.5" />
      <rect class="b-win" x="-5" y="-6.6" width="3.4" height="4.2" rx="0.5" />
      <rect class="b-win" x="1.6" y="-6.6" width="3.4" height="4.2" rx="0.5" />
    </>
  );
}

function Roof({ city }: { city?: string }) {
  return (
    <>
      <path class="b-top" d="M-7.5 0H7.5l4-3h-15z" />
      <g class="b-sign">
        <rect x="-8" y="-15" width="16" height="13.4" rx="2.6" />
        {city && <CityGlyph id={city} x={-5.6} y={-14.2} size={11.2} color="var(--print-ink)" width={1.5} />}
      </g>
    </>
  );
}

/** A new part's place in the rise: up out of the ground (the ground floor, a house), or down onto
 * the floor under it (a hotel's upper floors and roof). */
const rising = (i: number, drop = false) => ({ "--i": i, ...(drop ? { "--from": "-34px", "--over": "-1px", "--o0": 0 } : {}) });

function Built({ at, n, from, tag = true }: { at: number; n: number; from: number; /** marked with its city (the board's) */ tag?: boolean }) {
  const city = CITY_AT[at]?.id;
  // (`b-body`: what stands, as one, for a rent paid there to bounce: rentSpace)
  if (n >= 5) {
    const fresh = from < 5;
    return (
      <g class="bldg hotel" data-at={tag ? at : undefined} transform={`scale(${BLD_K}) translate(0 20)`}>
        <ellipse class="b-ground" rx="13.5" ry="3.4" cy="0.6" />
        <g class="b-body">
          <g clip-path={fresh ? "url(#rb-above)" : undefined}>
            {[0, 1, 2].map((f) => (
              <g key={f} transform={`translate(0 ${-f * 8.5})`}>
                <g class={fresh ? "b-new" : undefined} style={fresh ? rising(f, f > 0) : undefined}>
                  <Floor />
                </g>
              </g>
            ))}
            <g transform="translate(0 -25.5)">
              <g class={fresh ? "b-new" : undefined} style={fresh ? rising(3, true) : undefined}>
                <Roof city={city} />
              </g>
            </g>
          </g>
        </g>
        {fresh && <Dust key={from} xs={[0]} w={18} />}
      </g>
    );
  }
  // (four in a row stand close, as town houses do, to stay on their space)
  const fresh = Array.from({ length: n - Math.min(from, n) }, (_, k) => Number(houseX(from + k, n)));
  return (
    <g class="bldg" data-at={tag ? at : undefined} transform={`scale(${BLD_K}) translate(0 8)`}>
      <ellipse class="b-ground" rx={((n * houseGap(n)) / 2 + 4).toFixed(1)} ry="3" cy="0.6" />
      <g class="b-body">
        {Array.from({ length: n }, (_, i) => (
          <g key={i} transform={`translate(${houseX(i, n)} 0)`} clip-path={i >= from ? "url(#rb-above)" : undefined}>
            <g class={i >= from ? "b-new" : undefined} style={i >= from ? rising(i - from) : undefined}>
              <House />
            </g>
          </g>
        ))}
      </g>
      {/* (a burst for each building, so a new key each time) */}
      {fresh.length > 0 && <Dust key={from} xs={fresh} w={12} />}
    </g>
  );
}

/**
 * A city's buildings on a patch of its own ground, for a list (ui/Assets.tsx: where a phone builds, the
 * board under the sheet): the same little models as the board's, drawn bigger, coming up out of the
 * ground as they're built (`from`) and sinking back as they're sold (`gone`), as on the board.
 */
export function Lot({ at, n, from, gone, color }: { at: number; n: number; from: number; gone?: Gone; color?: string }) {
  // (each drawing's foot on the ground line: a house row's is 12 under its middle, a hotel's 30)
  const foot = (hotel: boolean) => `translate(0 ${hotel ? -30 : -12})`;
  return (
    <svg class="lot" data-at={at} viewBox="-46 -64 92 72" overflow="visible" aria-hidden="true">
      <ellipse class="lot-ground" rx="40" ry="6.5" cy="1.5" style={color ? { fill: color } : undefined} />
      {gone && (
        <g transform={foot(gone.was >= 5)}>
          <Sold key={gone.key} at={at} was={gone.was} n={gone.n} />
        </g>
      )}
      {n > 0 && (
        <g transform={foot(n >= 5)}>
          <Built at={at} n={n} from={from} tag={false} />
          {from < n && !gone && <Moment key={`${from}:${n}`} at={at} n={n} from={from} big={2} />}
        </g>
      )}
    </svg>
  );
}

/** How much bigger a new building comes up than it will stand (`BuildFx`). */
const BIG = 3.2;

/**
 * A building just put up, as the moment of it (drawn over everything else on the board): it comes up
 * out of the ground BIG times its size, where it's going to stand, lands with a jolt that shakes it,
 * in a burst of dust and clods as big; it stands a moment, then settles down to its own size on its
 * spot, over the real one (`Built`, which has come up small under it meanwhile), and fades into it.
 * A hotel's floors land one on another first. Its sound keeps time with it (sound.ts sfx.build).
 */
function BuildFx({ at, n, from, rot, stand }: { at: number; n: number; from: number; rot: number; stand: number }) {
  const [x, y] = xy(angleOf(at), RBLD);
  return (
    <Up x={x} y={y} rot={rot} stand={stand}>
      <Moment at={at} n={n} from={from} big={BIG} />
    </Up>
  );
}

/** The new parts of a city's buildings coming up `big` times their size and settling to it (BuildFx on
 * the board; a city's Lot in a list, smaller). */
function Moment({ at, n, from, big }: { at: number; n: number; from: number; big: number }) {
  const hotel = n >= 5;
  const parts = hotel ? [0] : Array.from({ length: n - from }, (_, k) => from + k);
  return (
    <g class={`bldg bfx${hotel ? " hotel" : ""}`} transform={`scale(${BLD_K}) translate(0 ${hotel ? 20 : 8})`} style={{ "--big": big }} aria-hidden="true">
      <g class="bfx-shake">
        {parts.map((i, k) => (
          <g key={i} transform={`translate(${hotel ? 0 : houseX(i, n)} 0)`}>
            <g transform={`scale(${big})`}>
              <Pit xs={[0]} w={hotel ? 16 : 11} i0={k} />
            </g>
            <g class="bfx-zoom" style={{ "--i": k }}>
              <g clip-path="url(#rb-above)">
                {hotel ? (
                  <>
                    {[0, 1, 2].map((f) => (
                      <g key={f} transform={`translate(0 ${-f * 8.5})`}>
                        <g class="b-up" style={rising(f, f > 0)}>
                          <Floor />
                        </g>
                      </g>
                    ))}
                    <g transform="translate(0 -25.5)">
                      <g class="b-up" style={rising(3, true)}>
                        <Roof city={CITY_AT[at]?.id} />
                      </g>
                    </g>
                  </>
                ) : (
                  <g class="b-up" style={rising(k)}>
                    <House />
                  </g>
                )}
              </g>
            </g>
            <g transform={`scale(${big})`}>
              <Dust xs={[0]} w={hotel ? 18 : 12} i0={k} />
            </g>
          </g>
        ))}
      </g>
    </g>
  );
}

/** What was just sold sinking back into the ground, where it stood (a hotel's whole, or the houses at
 * the end of the row). Not a `.bldg[data-at]`: what stands on the city is only what's left. */
function Sold({ at, was, n }: { at: number; was: number; n: number }) {
  if (was >= 5)
    return (
      <g class="bldg gone" transform={`scale(${BLD_K}) translate(0 20)`} aria-hidden="true">
        <g clip-path="url(#rb-above)">
          <g class="b-sink tall">
            {[0, 1, 2].map((f) => (
              <g key={f} transform={`translate(0 ${-f * 8.5})`}>
                <Floor />
              </g>
            ))}
            <g transform="translate(0 -25.5)">
              <Roof city={CITY_AT[at]?.id} />
            </g>
          </g>
        </g>
        <Dust xs={[0]} w={18} sink />
      </g>
    );
  const xs = Array.from({ length: was - n }, (_, k) => Number(houseX(n + k, was)));
  return (
    <g class="bldg gone" transform={`scale(${BLD_K}) translate(0 8)`} aria-hidden="true">
      {xs.map((x, k) => (
        <g key={k} transform={`translate(${x} 0)`} clip-path="url(#rb-above)">
          <g class="b-sink">
            <House />
          </g>
        </g>
      ))}
      <Dust xs={xs} w={12} sink />
    </g>
  );
}

/** The ground opening under a new building's foot (`xs`: where each one comes up), before it's out. */
function Pit({ xs, w, i0 = 0 }: { xs: number[]; w: number; i0?: number }) {
  return (
    <g class="b-pit" aria-hidden="true">
      {xs.map((x, k) => (
        <ellipse key={k} cx={x} cy="0.4" rx={w / 2} ry={w / 5} style={{ "--i": i0 + k }} />
      ))}
    </g>
  );
}

/** Six clods of the ground each building broke, flying up and falling back (where they land: dx, and
 * how high they go: up, board units), its dust blowing out either side, and a ring where it landed. */
const CLODS: [number, number][] = [
  [-13, 15],
  [-8, 21],
  [-3, 12],
  [4, 19],
  [9, 13],
  [14, 17],
];

/** The burst at a new building's foot (or a sold one's, smaller: `sink`). */
function Dust({ xs, w, sink, i0 = 0 }: { xs: number[]; w: number; sink?: boolean; i0?: number }) {
  return (
    <g class={`b-dust${sink ? " sink" : ""}`} aria-hidden="true">
      {xs.map((x, k) => (
        <g key={k} transform={`translate(${x} 0)`} style={{ "--i": i0 + k }}>
          <ellipse class="ring" rx={w * 0.55} ry={w * 0.2} cy="0.4" />
          <ellipse class="l" cx={(-w / 2).toFixed(1)} cy="-1" rx="5" ry="2.6" />
          <ellipse class="l far" cx={(-w / 2 - 2).toFixed(1)} cy="-3" rx="3.6" ry="2" />
          <ellipse class="r" cx={(w / 2).toFixed(1)} cy="-1" rx="5" ry="2.6" />
          <ellipse class="r far" cx={(w / 2 + 2).toFixed(1)} cy="-3" rx="3.6" ry="2" />
          {!sink &&
            CLODS.map(([dx, up], c) => (
              <g key={c} class="clod-x" style={{ "--dx": `${dx}px`, "--c": c }}>
                <g class="clod-y" style={{ "--up": `${-up}px`, "--c": c }}>
                  <rect class="clod" x="-1.3" y="-1.3" width="2.6" height="2.6" rx="0.6" />
                </g>
              </g>
            ))}
        </g>
      ))}
    </g>
  );
}

/** Eight sparks flying out of a city's owner mark when it's bought, in the team's colour and gold. */
function Burst({ color }: { color: string }) {
  return (
    <g class="burst" aria-hidden="true">
      {Array.from({ length: 8 }, (_, i) => (
        <g key={i} style={{ transform: `rotate(${i * 45 + 22.5}deg)` }}>
          <rect class="spark" x="-2" y="-4" width="4" height="8" rx="1.2" style={{ "--c": i % 2 ? color : "var(--coin)" }} />
        </g>
      ))}
    </g>
  );
}

/** Where the travel boom's fireworks go off over the map, and when (s). */
const BOOMS: [number, number, number][] = [
  [-150, -110, 0],
  [150, -70, 0.35],
  [-30, 150, 0.7],
  [170, 160, 1.05],
  [-190, 120, 1.35],
];

/**
 * What a world event does on the board as it comes (engine/world.ts), for about three seconds: the
 * crisis's chart falls across a darkened map; the boom's fireworks; the AI's circuits spread from the
 * middle; the supersonic airliner crosses with its contrail and a sonic boom; a meteor streaks in from
 * outside the ring and hits its city; a city locked down sends out slow blue rings. Numbers stay upright.
 */
function WorldMoment({ kind, at, rot }: { kind: WorldId; at?: number; rot: number }) {
  if (kind === "crash")
    return (
      <g class="wf wf-crash" aria-hidden="true">
        <circle class="wf-veil" r={RMAP} />
        <polyline class="wf-line" pathLength="1" points="-262,-126 -204,-86 -152,-132 -96,-40 -44,-70 16,26 70,-4 128,104 182,78 236,170" />
        <path class="wf-line wf-head" pathLength="1" d="M206 172l32 4-6-32" />
        <Up x={0} y={0} rot={rot}>
          <text class="wf-big" y="34">−15%</text>
        </Up>
      </g>
    );
  if (kind === "boom")
    return (
      <g class="wf wf-boom" aria-hidden="true">
        {BOOMS.map(([x, y, d], i) => (
          <g key={i} transform={`translate(${x} ${y})`}>
            <g class="wf-burst" style={{ "--d": `${d}s` }}>
              {Array.from({ length: 12 }, (_, k) => (
                <line key={k} x1="0" y1="-22" x2="0" y2="-88" transform={`rotate(${k * 30})`} />
              ))}
            </g>
          </g>
        ))}
        <Up x={0} y={0} rot={rot}>
          <text class="wf-big" y="34">×1.5</text>
        </Up>
      </g>
    );
  if (kind === "ai")
    return (
      <g class="wf wf-ai" aria-hidden="true">
        {Array.from({ length: 8 }, (_, k) => (
          <g key={k} transform={`rotate(${k * 45 + 12})`}>
            <path class="wf-trace" pathLength="1" d="M0-44V-112H46V-190H20V-262" style={{ "--d": `${(k % 4) * 0.12}s` }} />
            <circle class="wf-node" cx="20" cy="-262" r="8" style={{ "--d": `${0.95 + (k % 4) * 0.12}s` }} />
          </g>
        ))}
        <circle class="wf-core" r="44" />
        <Up x={0} y={0} rot={rot}>
          <text class="wf-big" y="34">+$50</text>
        </Up>
      </g>
    );
  if (kind === "invention")
    return (
      <g class="wf wf-jet" aria-hidden="true" transform="rotate(-19)">
        <line class="wf-contrail" pathLength="1" x1="-470" y1="0" x2="470" y2="0" />
        <circle class="wf-sonic" r="60" />
        <g class="wf-plane">
          <path d="M34 0L-6-6-22-30h-10l6 26-18 2-8-10h-8l4 18-4 18h8l8-10 18 2-6 26h10l16-24z" />
        </g>
      </g>
    );
  if (at === undefined) return null;
  const deg = angleOf(at);
  const [tx, ty] = xy(deg, RM - 6);
  if (kind === "terror")
    return (
      <g class="wf wf-terror" aria-hidden="true" transform={`translate(${tx.toFixed(1)} ${ty.toFixed(1)})`}>
        {[0, 0.55, 1.1].map((d) => (
          <circle key={d} class="wf-ring" r="38" style={{ "--d": `${d}s` }} />
        ))}
      </g>
    );
  // The meteor: in over the ring's rim, a few spaces back, down onto the city (in sight all the way).
  const [sx, sy] = xy(deg - 34, 486);
  const len = Math.hypot(sx - tx, sy - ty);
  const ang = (Math.atan2(sy - ty, sx - tx) * 180) / Math.PI;
  return (
    <g class="wf wf-meteor" aria-hidden="true" transform={`translate(${tx.toFixed(1)} ${ty.toFixed(1)})`}>
      <g transform={`rotate(${ang.toFixed(1)})`}>
        <g class="wf-fly" style={{ "--l": `${len.toFixed(0)}px` }}>
          <line class="wf-tail" x1="14" y1="0" x2="260" y2="0" />
          <line class="wf-tail wf-tail-in" x1="14" y1="0" x2="150" y2="0" />
          <circle class="wf-rock" r="22" />
        </g>
      </g>
      <circle class="wf-flash" r="96" />
      <circle class="wf-shock" r="52" />
      {Array.from({ length: 7 }, (_, k) => (
        <g key={k} transform={`rotate(${k * 51 + 20})`}>
          <circle class="wf-debris" cy="-12" r="5" />
        </g>
      ))}
    </g>
  );
}

/** A ring between two radii round the middle (filled even-odd). */
const ring = (ro: number, ri: number) =>
  `M${-ro} 0a${ro} ${ro} 0 1 0 ${2 * ro} 0a${ro} ${ro} 0 1 0 ${-2 * ro} 0ZM${-ri} 0a${ri} ${ri} 0 1 0 ${2 * ri} 0a${ri} ${ri} 0 1 0 ${-2 * ri} 0Z`;

/** How far the board's edge shows under its face (board units): flat, and leaning back. */
const EDGE = { flat: 7, lean: 15 };
/** The ring's outer band, where the colours are: the lacquer's gloss lies on it. */
const GLOSS_D = `M${-RO} 0a${RO} ${RO} 0 1 0 ${2 * RO} 0a${RO} ${RO} 0 1 0 ${-2 * RO} 0ZM${-RB + 6} 0a${RB - 6} ${RB - 6} 0 1 1 ${2 * (RB - 6)} 0a${RB - 6} ${RB - 6} 0 1 1 ${-2 * (RB - 6)} 0Z`;

/** The board's light and shade: its shadow on the table, its edge, the lamp and the gloss. */
function BoardDefs() {
  return (
    <defs aria-hidden="true">
      <radialGradient id="rb-shadow" gradientUnits="userSpaceOnUse" cx="0" cy="0" r={RO + 24}>
        <stop offset="0.82" style={{ stopColor: "var(--night-shade)", stopOpacity: 0.7 }} />
        <stop offset="0.93" style={{ stopColor: "var(--night-shade)", stopOpacity: 0.32 }} />
        <stop offset="1" style={{ stopColor: "var(--night-shade)", stopOpacity: 0 }} />
      </radialGradient>
      <linearGradient id="rb-edge" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0.45" style={{ stopColor: "var(--board-edge-hi)", stopOpacity: 1 }} />
        <stop offset="1" style={{ stopColor: "var(--board-edge)", stopOpacity: 1 }} />
      </linearGradient>
      <radialGradient id="rb-lamp" cx="0.3" cy="0.22" r="0.85">
        <stop offset="0" style={{ stopColor: "var(--lamp)", stopOpacity: 0.16 }} />
        <stop offset="0.45" style={{ stopColor: "var(--lamp)", stopOpacity: 0.05 }} />
        <stop offset="1" style={{ stopColor: "var(--lamp)", stopOpacity: 0 }} />
      </radialGradient>
      {/* (the lamp out, for a city's New Year: the islands keep some light of their own) */}
      <radialGradient id="rb-dark" gradientUnits="userSpaceOnUse" cx="0" cy="0" r={RO}>
        <stop offset="0" style={{ stopColor: "var(--night-shade)", stopOpacity: 0.34 }} />
        <stop offset={(RMAP / RO).toFixed(3)} style={{ stopColor: "var(--night-shade)", stopOpacity: 0.5 }} />
        <stop offset={((RMAP + 30) / RO).toFixed(3)} style={{ stopColor: "var(--night-shade)", stopOpacity: 0.68 }} />
      </radialGradient>
      <radialGradient id="rb-gloss" gradientUnits="userSpaceOnUse" cx="0" cy="0" r={RO}>
        <stop offset={((RB - 6) / RO).toFixed(3)} style={{ stopColor: "var(--board-ink)", stopOpacity: 0 }} />
        <stop offset={((RB + 8) / RO).toFixed(3)} style={{ stopColor: "var(--board-ink)", stopOpacity: 0.13 }} />
        <stop offset={((RO - 7) / RO).toFixed(3)} style={{ stopColor: "var(--board-ink)", stopOpacity: 0.04 }} />
        <stop offset="1" style={{ stopColor: "var(--night-shade)", stopOpacity: 0.22 }} />
      </radialGradient>
      {/* (a building coming up out of the ground, or going back into it: only what's above its foot shows,
          in the drawing's own units, its foot at 0) */}
      <clipPath id="rb-above">
        <rect x="-30" y="-70" width="60" height="70.8" />
      </clipPath>
    </defs>
  );
}

/** A token sent straight to a space (Beijing's Central Axis, an Air Miles route: ui/Board.tsx
 * straightMoves): how long its flight over the middle of the board takes (ms), and how high it goes. */
export const STRAIGHT_MS = 1100;
const STRAIGHT_HOP = 90;
/** A token sent on from where its walk ended (to Immigration) stands there this long first (ms). */
const SENT_ON_MS = 450;
/** A token walking round: how high it hops (board units) and how long it stays squashed as it lands (ms). */
const HOP = { h: 22, land: 160 };
/** Making room, or closing up as one leaves: a little hop over to its new place (board units, ms by how far). */
const OVER = { h: 7, ms: (far: number) => Math.min(620, 220 + 1.6 * far) };
/** How far from where it stands a token is drawn, stepping over there, and how much bigger. */
type Off = { x: number; y: number; k: number };
const inOut = (p: number) => (p < 0.5 ? 2 * p * p : 1 - 2 * (1 - p) * (1 - p));

const SVG_NS = "http://www.w3.org/2000/svg";

/**
 * A token steps onto space `at` of the board `svg`: the space lights up under it for a moment; where
 * the move ends (`last`) it lights gold, sinks and comes back up, and a ring spreads out from under the
 * token. By a ride's walk (ui/Ride.tsx), every space, and a hop's landing here; never with reduced
 * motion. The light and the ring are drawn for the moment in the board's `.presses` layer and taken
 * away after.
 */
export function pressSpace(svg: SVGSVGElement | null | undefined, at: number, last = false) {
  if (stage.print && stage.print.svg === svg && BOARD[at]) {
    stage.print.presses.push({ at, last, start: performance.now() });
    return;
  }
  const sp = svg?.querySelector<SVGGElement>(`.sp[data-at="${at}"]`);
  const layer = svg?.querySelector<SVGGElement>(".presses");
  if (!sp || !layer || typeof sp.animate !== "function" || !BOARD[at]) return;
  // (the space itself sinks only where the move ends: moving it draws its city, its marks and its
  // buildings again every frame, the light alone is cheap)
  if (last)
    sp.animate([{ transform: "none" }, { transform: "scale(0.9)", offset: 0.3 }, { transform: "none" }], {
      duration: 460,
      easing: "cubic-bezier(0.25, 0.8, 0.35, 1)",
    });
  const lit = document.createElementNS(SVG_NS, "path");
  lit.setAttribute("d", wedge(at, CORNER[BOARD[at].k] ? RO + 6 : RO));
  lit.setAttribute("class", last ? "step-lit last" : "step-lit");
  layer.appendChild(lit);
  lit.animate([{ opacity: 0 }, { opacity: last ? 0.62 : 0.42, offset: 0.2 }, { opacity: 0 }], { duration: last ? 700 : 420, easing: "ease-out" }).onfinish = () => lit.remove();
  if (!last) return;
  const [x, y] = xy(angleOf(at), RT);
  const ring = document.createElementNS(SVG_NS, "circle");
  ring.setAttribute("cx", x.toFixed(1));
  ring.setAttribute("cy", y.toFixed(1));
  ring.setAttribute("r", "26");
  ring.setAttribute("class", "step-ring");
  layer.appendChild(ring);
  ring.animate([{ transform: "scale(0.6)", opacity: 0.75 }, { transform: "scale(3.4)", opacity: 0 }], { duration: 720, easing: "cubic-bezier(0.2, 0.7, 0.3, 1)" }).onfinish = () =>
    ring.remove();
}

/**
 * Rent paid on city `at` of the board `svg`: its buildings bounce on the spot, their doors and windows
 * lit up and their fronts catching the light, the till's moment (a city with none: its owner's chip
 * bounces). A big one (`big`) bounces twice and sends a ring of gold out round it. Never with reduced
 * motion (ui/Board.tsx); drawn by marking what stands there for a moment (art.css b-rent).
 */
export function rentSpace(svg: SVGSVGElement | null | undefined, at: number, big = false) {
  if (!svg) return;
  const el = svg.querySelector<SVGGElement>(`.bldg[data-at="${at}"]`) ?? svg.querySelector<SVGGElement>(`.sp[data-at="${at}"] .owned`);
  if (!el) return;
  // (from the top again if the last one is still going)
  delete el.dataset.rent;
  void el.getBoundingClientRect();
  el.dataset.rent = big ? "big" : "";
  const key = String(performance.now());
  el.dataset.rentKey = key;
  window.setTimeout(() => {
    if (el.dataset.rentKey !== key) return;
    delete el.dataset.rent;
    delete el.dataset.rentKey;
  }, big ? 2100 : 1500);
  const layer = svg.querySelector<SVGGElement>(".presses");
  if (!big || !layer || typeof layer.animate !== "function") return;
  const [x, y] = xy(angleOf(at), RBLD);
  const ring = document.createElementNS(SVG_NS, "circle");
  ring.setAttribute("cx", x.toFixed(1));
  ring.setAttribute("cy", y.toFixed(1));
  ring.setAttribute("r", "30");
  ring.setAttribute("class", "rent-ring");
  layer.appendChild(ring);
  ring.animate([{ transform: "scale(0.5)", opacity: 0.9 }, { transform: "scale(3.6)", opacity: 0 }], { duration: 1000, delay: 120, easing: "cubic-bezier(0.2, 0.7, 0.3, 1)" }).onfinish = () =>
    ring.remove();
}

/**
 * The auctioneer's gavel striking a sale's stamp as it comes down (art.css fx-gavel), then lifting
 * away. Drawn about the end of its handle, where it's held, half as big again: its head's face, (-48, 14)
 * from there, meets the top of the stamp at (24, -17).
 */
function Gavel() {
  return (
    <g transform="translate(96 -38) scale(1.5)" aria-hidden="true">
      <g class="gavel">
        <rect class="gv-handle" x="-44" y="-3.2" width="50" height="6.4" rx="3.2" />
        <rect class="gv-head" x="-56" y="-14" width="16" height="28" rx="4" />
        <rect class="gv-band" x="-56" y="-14" width="16" height="4.5" rx="2" />
        <rect class="gv-band" x="-56" y="9.5" width="16" height="4.5" rx="2" />
      </g>
    </g>
  );
}

/** The spaces a question in play is about (ui/aim.ts): where it would take the token. */
export interface AimMark {
  /** The spaces lit, the one asked about most first. */
  spaces: number[];
  /** Where the token stands: a path from there to the first space, round the ring as it walks, or
   * straight across the middle (`across`). */
  from?: number;
  across?: boolean;
  /** One question: each new one lights up anew. */
  key: string;
  /** Lit only for a moment (ms), as a city tapped on a phone is (ui/spot.ts): it breathes twice and goes. */
  flash?: number;
}

/** A path's arrow: how long, and half how wide (board units). */
const ARROW = { l: 34, w: 17 };

/** An arrow with its tip at (tx, ty), pointing along (ux, uy). */
function arrowAt(tx: number, ty: number, ux: number, uy: number): string {
  const bx = tx - ux * ARROW.l;
  const by = ty - uy * ARROW.l;
  const px = -uy * ARROW.w;
  const py = ux * ARROW.w;
  const p = (x: number, y: number) => `${x.toFixed(1)} ${y.toFixed(1)}`;
  return `M${p(tx, ty)}L${p(bx + px, by + py)}L${p(bx - px, by - py)}Z`;
}

/** The path from where a token stands to the space a question is about, and its arrow; none if the
 * question has no path. Round the ring the way the tokens walk, or straight across the middle. */
function aimPath(aim: AimMark): { d: string; head: string } | null {
  const to = aim.spaces[0];
  if (aim.from === undefined || to === undefined || to === aim.from) return null;
  if (aim.across) {
    // (from under the token, through the middle of the board, to just short of where it would stand)
    const [x0, y0] = xy(angleOf(aim.from), RT - 30);
    const [tx, ty] = xy(angleOf(to), RT - 24);
    const len = Math.hypot(tx - x0, ty - y0);
    const ux = (tx - x0) / len;
    const uy = (ty - y0) / len;
    return { d: `M${x0.toFixed(1)} ${y0.toFixed(1)}L${(tx - ux * ARROW.l).toFixed(1)} ${(ty - uy * ARROW.l).toFixed(1)}`, head: arrowAt(tx, ty, ux, uy) };
  }
  // (clockwise, as the spaces count: from just past the token to just short of the space's middle)
  const a0 = angleOf(aim.from) + 5;
  let tip = angleOf(to) - 4;
  while (tip <= a0) tip += 360;
  const base = tip - ((ARROW.l / RT) * 180) / Math.PI;
  const [x0, y0] = xy(a0, RT);
  const [x1, y1] = xy(base, RT);
  const [tx, ty] = xy(tip, RT);
  const th = (tip * Math.PI) / 180;
  return {
    d: `M${x0.toFixed(1)} ${y0.toFixed(1)}A${RT} ${RT} 0 ${base - a0 > 180 ? 1 : 0} 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`,
    head: arrowAt(tx, ty, Math.cos(th), Math.sin(th)),
  };
}

/**
 * The spaces a question in play is about, lit so the players see where it would take the token (the
 * spaces themselves glow gold under what's on them: RoundBoard). Round each, a bright edge with a
 * glow off it, breathing three times as the question comes and then holding lit (a light that never
 * stops keeps a phone drawing); a ring spreads from it each breath. The one asked about most comes
 * first, brightest. A dashed path runs to it from the token, its dashes marching toward it. A city
 * tapped on a phone (`flash`) breathes twice and goes out. art.css .aim.
 */
function AimMarks({ aim }: { aim: AimMark }) {
  const path = aimPath(aim);
  return (
    <g class={aim.flash ? "aim flash" : "aim"} style={aim.flash ? { "--flash": `${aim.flash}ms` } : undefined} aria-hidden="true">
      {path && (
        <>
          <path class="aim-shade" d={path.d} />
          <path class="aim-path" d={path.d} />
          <path class="aim-head" d={path.head} />
        </>
      )}
      {aim.spaces.map((at, i) => {
        const d = wedge(at, CORNER[BOARD[at].k] ? RO + 6 : RO);
        const [cx, cy] = xy(angleOf(at), (RI + RO) / 2);
        return (
          <g key={at} class={i === 0 ? "aim-sp main" : "aim-sp"}>
            <path class="aim-halo" d={d} />
            <path class="aim-edge" d={d} />
            <circle class="aim-ring" cx={cx.toFixed(1)} cy={cy.toFixed(1)} r="40" />
          </g>
        );
      })}
    </g>
  );
}

/** Gold coins in a heap, bigger the more there is (pictures: scripts/toys/bags.cjs), and how much it comes to. */
const HEAPS = [
  { from: 0, w: 51, h: 17.5 },
  { from: 250, w: 71, h: 32 },
  { from: 700, w: 71, h: 53 },
];
function PotHeap({ amount }: { amount: number }) {
  const k = HEAPS.reduce((best, x, i) => (amount >= x.from ? i : best), 0);
  const { w, h } = HEAPS[k];
  return (
    <g class="potheap" aria-hidden="true">
      <image href={file(`flat/pot-${k}.webp`)} x={-w / 2} y={12 - h} width={w} height={h} />
      <rect x={-37} y={-20 - h} width="74" height="28" rx="6" />
      <text y={1.5 - h}>${amount.toLocaleString("en-US")}</text>
    </g>
  );
}

/** A team that has just made a full set: its spaces light up one after another in its colour. */
export interface LitSet {
  key: string;
  color: string;
  /** Its spaces, in the order they light up. */
  spaces: number[];
  /** Made by a deal (or a team gone broke to this one): it lights up after the chips turn over. */
  late?: boolean;
}

/** A city's New Year on the board (ui/Midnight.tsx): the cities having it, their landmarks up from a few
 * seconds before (`on`), and their fireworks (world3d/year.ts), counted from `start` (performance.now() ms:
 * midnight). The 3D board plays its own. */
export interface YearFx {
  key: number;
  cities: string[];
  shells: Shell[];
  start: number;
  on: boolean;
  /** How long the fireworks go on (ms), and how big they're drawn. */
  show: number;
  by: number;
}

/** From how long before midnight the flat board goes dark for its fireworks (ms). */
export const YEAR_DARK = 3400;
/** The colours of the flat board's fireworks, two each. */
const FIRES = [
  ["#ffd27a", "#ff6f91"],
  ["#7fdcff", "#fff6e0"],
  ["#c79bff", "#ffd27a"],
  ["#8dffb8", "#ffd27a"],
  ["#ff9a5c", "#fff6e0"],
];

/** Those fireworks: the board in the dark, and each a line of light up from its island and a burst at the top of it. */
function YearFires({ fx, rot, stand }: { fx: YearFx; rot: number; stand: number }) {
  // (worked out once: the board is drawn again as they go on)
  const [late] = useState(() => (performance.now() - fx.start) / 1000);
  return (
    <g class="year-fires" aria-hidden="true">
      <circle class="year-dark" r={RO + 6} fill="url(#rb-dark)" style={{ "--dark": `${fx.show + YEAR_DARK}ms`, "--from": `${Math.round(-late * 1000 - YEAR_DARK)}ms` }} />
      {fx.shells.map((s, i) => {
        const [x, y] = placeOf(fx.cities[s.city] ?? fx.cities[0], RMAP);
        const up = s.up * 0.6 * (1 + (fx.by - 1) * 0.4);
        const [a, b] = FIRES[i % FIRES.length];
        return (
          <Up key={i} x={x} y={y} rot={rot} stand={stand}>
            <g style={{ "--d": `${(s.t - late).toFixed(2)}s`, "--a": a, "--b": b }}>
              <line class="yf-up" pathLength="1" x1="0" y1="-10" x2={(s.dx * 0.5).toFixed(0)} y2={(-up).toFixed(0)} />
              <g transform={`translate(${(s.dx * 0.5).toFixed(0)} ${(-up).toFixed(0)})`}>
                <g transform={`scale(${fx.by})`}>
                <g class={`yf-burst ${s.kind}`}>
                  {Array.from({ length: 20 }, (_, k) => (
                    <g key={k} transform={`rotate(${k * 18})`}>
                      {s.kind !== "ring" && <line x1="0" y1="-14" x2="0" y2={k % 2 ? -48 : -76} />}
                      <circle cx="0" cy={k % 2 ? -58 : -90} r={k % 2 ? 4.6 : 6} />
                    </g>
                  ))}
                </g>
                </g>
              </g>
            </g>
          </Up>
        );
      })}
    </g>
  );
}

/** The table turns 60 degrees a second at most (easing in and out); past this a fade is kinder. */
const TURN_MAX = 60;
const TURN_ACCEL = 300;
const FADE_PAST = 60;
const FADE_MS = 500;

export function RoundBoard({
  marks,
  tokens,
  focus = 0,
  active,
  flight,
  onPick,
  reduced,
  center,
  class: cls,
  rig,
  riding,
  focusAt = 180,
  walks,
  turn,
  tokenScale = TOKEN_SCALE.phone,
  toyScale = tokenScale,
  pictures = true,
  ahead,
  fx,
  worldFx,
  worldMark,
  lean = 0,
  lang = "en",
  lit,
  year,
  fallen,
  visited,
  aim,
  straight,
  pot,
  turnAfter = 0,
}: {
  marks: (SpaceMark | null)[];
  tokens: TokenMark[];
  /** Space to turn to the bottom. */
  focus?: number;
  /** Space of the token whose turn it is. */
  active?: number;
  /** The seat whose turn it is: its token hops (not the others sharing its space). */
  turn?: number;
  /** How big the tokens are (TOKEN_SCALE), and what stands where they do: the 3D board's toys, if it's on
   * its way or up (TOY_SCALE). */
  tokenScale?: number;
  toyScale?: number;
  flight?: Flight | null;
  onPick?: (at: number) => void;
  reduced?: boolean;
  /** Drawn over the middle of the map, not turning. */
  center?: ComponentChildren;
  class?: string;
  /** Filled in for a first-person move to drive the table. */
  rig?: { current: Rig | null };
  /** The seat on a first-person move: its token is drawn by the ride, and the table is the ride's. */
  riding?: number | null;
  /** Where on screen (degrees clockwise from 12 o'clock) the focus space is turned to: the bottom (180)
   * on the big screen, 9 o'clock (270) on a phone. */
  focusAt?: number;
  /** When other teams' tokens start walking and how long a space takes (performance.now() ms), so
   * they move in step with the thrower's ride; and where the walk ends when the token was sent on from
   * there (`via`: to Immigration), to fly straight on from there once it's walked it. */
  walks?: Record<number, { start: number; per: number; via?: number }>;
  /** Its pictures: the islands in the middle, the toys on their spaces. Not while nobody sees it (the 3D
   * board on its way, behind a curtain): nothing is fetched for it then. */
  pictures?: boolean;
  /** This board is the one that stays (no 3D one is on its way): what may still come up in the game is
   * brought in ahead. */
  ahead?: boolean;
  /** Stamps for a moment on a space (`BoardFx`). */
  fx?: BoardFx[];
  /** A world event as it comes (`WorldFx`; not with reduced motion), and the city one in force has struck (`WorldMark`). */
  worldFx?: WorldFx | null;
  worldMark?: WorldMark | null;
  /** How far the board leans back at rest (degrees; ui/Board.tsx boardLean): what stands on it is drawn
   * taller by as much as the lean shortens it (`standOf`), so it stands up off the board. */
  lean?: number;
  /** The players' language: a city's space carries its Chinese name, or its airport code. */
  lang?: "zh" | "en";
  /** Full sets just made (`LitSet`; not with reduced motion). */
  lit?: LitSet[];
  /** A city's New Year, on the flat board (`YearFx`; its fireworks not with reduced motion). */
  year?: YearFx | null;
  /** Teams gone broke a moment ago (`Fallen`): their tokens fall over (not with reduced motion), and
   * their cities go after their stamp. */
  fallen?: Fallen[];
  /** The spaces the question in play is about (`AimMark`, ui/aim.ts): lit, with a path from the token. */
  aim?: AimMark | null;
  /** Tokens sent straight to a space (by seat: when they set off, performance.now() ms): they fly there
   * over the middle of the board, rather than walking round (`STRAIGHT_MS`). */
  straight?: Record<number, number>;
  /** What lies at the Transit Lounge, drawn on its space (none: null; the 3D board has its own, world3d/pot.ts). */
  pot?: number | null;
  /** The table waits until then (performance.now() ms) to turn to its new resting place: this phone's
   * own token flying straight across lands first, in sight. */
  turnAfter?: number;
  /** The cities the teams have been to: little planes fly between them over the map (`MapLife`). */
  visited?: string[];
}) {
  const svgRef = useRef<SVGSVGElement>(null);
  // (the islands, a picture under the board, a layer of its own: turning it doesn't draw it again)
  const mapRef = useRef<HTMLImageElement>(null);
  const [mapOn, setMapOn] = useState(false);
  const map = served && pictures;
  // (once the islands are in: the faces the toys may pull and the landmarks that may go up; one by one as
  // they're wanted on a phone that saves data)
  const cast = ahead && map && mapOn && !savingData() ? [...new Set(tokens.map((tk) => CHARACTERS[tk.kind % CHARACTERS.length].key))].sort().join() : "";
  useEffect(() => {
    if (!cast) return;
    const soon = setTimeout(() => void bringAll(cast.split(",")), 1500);
    return () => clearTimeout(soon);
  }, [cast]);
  const ridingRef = useRef(false);
  ridingRef.current = riding !== undefined && riding !== null;
  // (life on the map, turning with it: MapLife)
  const lifeRef = useRef<HTMLDivElement>(null);
  const cam = useRef<SVGGElement>(null);
  const ref = useRef<SVGGElement>(null);
  const rot = useRef(focusAt - angleOf(focus));
  // Everything that stays upright, found once per drawing rather than on every frame of a turn, with
  // where it sits round the ring (degrees from 12 o'clock, before the table turns).
  // (a token walking round moves its own: its place is read again when it has)
  const ups = useRef<{ el: SVGGElement; x?: string; y?: string; at: string; angle: number; shown: number }[]>([]);
  useLayoutEffect(() => {
    ups.current = ref.current ? Array.from(ref.current.querySelectorAll<SVGGElement>("[data-up]")).map((el) => ({ el, at: "", angle: 0, shown: NaN })) : [];
  });

  const apply = (r: number, near?: { at: number; span: number }) => {
    rot.current = r;
    const g = ref.current;
    if (!g) return;
    g.setAttribute("transform", `rotate(${r.toFixed(2)})`);
    if (stage.print && stage.print.svg === svgRef.current) stage.print.drawn = r;
    // (the islands under the board turn with the table, and the life on them)
    if (mapRef.current) mapRef.current.style.transform = `rotate(${r.toFixed(2)}deg)`;
    if (lifeRef.current) lifeRef.current.style.transform = `rotate(${r.toFixed(2)}deg)`;
    upright(r, near);
  };
  const standRef = useRef(1);
  standRef.current = standOf(lean);
  const upright = (r: number, near?: { at: number; span: number }) => {
    if (stage.print && stage.print.svg === svgRef.current) {
      stage.print.near = near;
      return;
    }
    const back = `rotate(${(-r).toFixed(2)})`;
    const up = standTf(standRef.current);
    for (const u of ups.current) {
      const { x, y, lift } = u.el.dataset;
      if (x !== u.x || y !== u.y) {
        u.x = x;
        u.y = y;
        u.at = `translate(${x} ${y}) `;
        u.angle = (Math.atan2(Number(x), -Number(y)) * 180) / Math.PI;
        u.shown = NaN;
      }
      // (a fraction of a degree isn't worth the browser's work; turned in step, it never adds up)
      if (Math.abs(u.shown - r) < 0.35 || !u.el.isConnected) continue;
      if (near && Math.abs(((((u.angle + r - near.at) % 360) + 540) % 360) - 180) > near.span) continue;
      u.shown = r;
      u.el.setAttribute("transform", `${u.at}${back}${lift ? ` translate(0 ${lift})` : ""}${u.el.dataset.stand !== undefined ? up : ""}`);
    }
  };

  const focusRef = useRef({ focus, focusAt });
  focusRef.current = { focus, focusAt };
  useLayoutEffect(() => {
    if (!rig) return;
    rig.current = svgRef.current && {
      svg: svgRef.current,
      turn: apply,
      upright,
      rotation: () => rot.current,
      lean,
      focusRotation: () => {
        // The nearest way round to where the table rests.
        const target = focusRef.current.focusAt - angleOf(focusRef.current.focus);
        return rot.current + (((((target - rot.current) % 360) + 540) % 360) - 180);
      },
    };
  });

  const turnAfterRef = useRef(turnAfter);
  turnAfterRef.current = turnAfter;
  useLayoutEffect(() => {
    // A move turns the table itself, and gives it back where it rests.
    if (riding !== undefined && riding !== null) return;
    const target = focusAt - angleOf(focus);
    const start = rot.current;
    const delta = ((((target - start) % 360) + 540) % 360) - 180;
    const svg = svgRef.current;
    if (reduced || Math.abs(delta) < 0.01) {
      apply(start + delta);
      return;
    }
    // (a token flying straight across lands before the table turns under it)
    const wait = turnAfterRef.current - performance.now();
    if (wait > 0) {
      let later = 0;
      let undo: (() => void) | void;
      const go = () => {
        later = 0;
        undo = turnFrom(start, delta, svg);
      };
      later = window.setTimeout(go, wait);
      return () => {
        if (later) {
          clearTimeout(later);
          apply(start + delta);
        } else if (undo) undo();
      };
    }
    return turnFrom(start, delta, svg);
  }, [focus, focusAt, reduced, riding]);

  /** Turn the table from `start` by `delta` degrees: round, or, a long way, dipping out and back turned.
   * Returns how to stop it (where it would have come to). */
  function turnFrom(start: number, delta: number, svg: SVGSVGElement | null): () => void {
    let raf = 0;
    if (Math.abs(delta) > FADE_PAST) {
      // A long way round: the board dips out and comes back turned, rather than spinning.
      const t0 = performance.now();
      let turned = false;
      const step = (now: number) => {
        const p = Math.min(1, (now - t0) / FADE_MS);
        if (p >= 0.5 && !turned) {
          turned = true;
          apply(start + delta);
        }
        const o = p < 1 ? Math.abs(2 * p - 1).toFixed(3) : "";
        if (svg) svg.style.opacity = o;
        if (mapRef.current) mapRef.current.style.opacity = o;
        if (lifeRef.current) lifeRef.current.style.opacity = o;
        if (p < 1) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
      return () => {
        cancelAnimationFrame(raf);
        if (svg) svg.style.opacity = "";
        if (mapRef.current) mapRef.current.style.opacity = "";
        if (lifeRef.current) lifeRef.current.style.opacity = "";
        if (!turned) apply(start + delta);
      };
    }
    const s = { at: start, vel: 0 };
    let last = performance.now();
    const goal = start + delta;
    const step = (now: number) => {
      // (by the clock, however slowly the frames come, a quarter of a second of it a frame at the most:
      // a slow screen turns as fast as a quick one, in fewer frames, and comes to rest: art/turn.ts)
      const dt = Math.min(0.25, (now - last) / 1000);
      last = now;
      const done = turnStep(s, goal, dt, TURN_MAX, TURN_ACCEL);
      apply(s.at);
      if (!done) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }

  // Tokens walk around the ring to their new space, with a little hop on each one: in step with the
  // thrower's ride when we know its beat (`walks`), at once otherwise. One sent straight to a space
  // (`straight`) flies there instead, over the middle of the board, in one long hop.
  const shown = useRef(new Map<number, number>());
  const walksRef = useRef(walks);
  walksRef.current = walks;
  const straightRef = useRef(straight);
  straightRef.current = straight;
  const posKey = tokens.map((t) => `${t.seat}:${t.at}`).join(",");
  // (where everybody stands: worked out when somebody has moved, from where they stood till then)
  const spotsKey = `${posKey}@${toyScale}`;
  const stood = useRef<{ key: string; spots: Map<number, Spot> } | null>(null);
  const spots = stood.current?.key === spotsKey ? stood.current.spots : standing(tokens, toyScale, stood.current?.spots);
  // (who is still on the way there; who has a walk to go, till when, and where it stood)
  const onWay = useRef(new Map<number, Off>());
  const setOff = useRef(new Map<number, { spot: Spot; till: number }>());
  // (till one that's sent on sets off, everybody is drawn in the order they stood in; in the order of their new
  // places as they close up: `redraw`)
  const waiting = useRef<{ till: number; spots?: ReadonlyMap<number, Spot> }>({ till: 0 });
  const [, redraw] = useState(0);
  // How far in front a team is drawn: the nearer to the viewer, the table where it comes to rest, the further. By
  // where it's drawn now: where it stood, while one that's sent on waits among them (`before`: as it's sent), and
  // that one till it's there.
  const layer = (seat: number, places: ReadonlyMap<number, Spot>, before?: ReadonlyMap<number, Spot>) => {
    const lies = ((focusRef.current.focusAt - angleOf(focusRef.current.focus)) * Math.PI) / 180;
    const now = performance.now();
    const walk = setOff.current.get(seat);
    const stoodAt = before?.get(seat) ?? (now < waiting.current.till ? waiting.current.spots?.get(seat) : undefined);
    const { x, y } = stoodAt ?? (walk && now < walk.till ? walk.spot : places.get(seat)!);
    return x * Math.sin(lies) + y * Math.cos(lies);
  };
  // (as they set off and as they come to their places: drawn again only if somebody is over one it stands behind)
  const inFront = () => {
    const places = stood.current?.spots;
    if (!places || !ref.current) return;
    const drawn = Array.from(ref.current.querySelectorAll<SVGGElement>("[data-seat]"), (el) => Number(el.dataset.seat)).filter((s) => places.has(s));
    const order = [...drawn].sort((a, b) => layer(a, places) - layer(b, places));
    if (order.some((s, i) => s !== drawn[i])) redraw((n) => n + 1);
  };
  useLayoutEffect(() => {
    const g = ref.current;
    const now = performance.now();
    const moves: { seat: number; from: number; delta: number; el: SVGGElement; fan: number; ring: number; own: number; start: number; per: number; pressed: number; straight: boolean; lead: Off; drawn?: Off }[] = [];
    // Those who stay, but not quite where they stood: they make room for one that comes, or close up behind one
    // that goes. (The 3D board's toys step over by themselves, world3d/main.ts: they're only told when.)
    const asides: { seat: number; el: SVGGElement; was: Off; spot: Spot; by: Off; ms: number; h: number; done: boolean }[] = [];
    for (const tk of tokens) {
      const from = shown.current.get(tk.seat);
      shown.current.set(tk.seat, tk.at);
      const spot = spots.get(tk.seat)!;
      const was = stood.current?.spots.get(tk.seat);
      const on = onWay.current.get(tk.seat);
      // (where it's drawn till now: a move picks it up there, here and in ui/Ride.tsx)
      const here: Off = was ? { x: was.x + (on?.x ?? 0), y: was.y + (on?.y ?? 0), k: was.k * (on?.k ?? 1) } : spot;
      if (was && from !== tk.at) stage.stood.set(tk.seat, here);
      if (from === undefined || reduced || !g || tk.seat === riding) continue;
      const el = g.querySelector<SVGGElement>(`[data-seat="${tk.seat}"]`);
      if (!el) continue;
      if (from === tk.at) {
        const by = { x: here.x - spot.x, y: here.y - spot.y, k: here.k / spot.k };
        const far = Math.hypot(by.x, by.y);
        if (far > 1 || Math.abs(by.k - 1) > 0.01) asides.push({ seat: tk.seat, el, was: here, spot, by, ms: OVER.ms(far), h: far > 12 ? OVER.h : 0, done: false });
        continue;
      }
      const delta = shortWay(tk.at - from);
      const { fan, ring, k: own } = spot;
      // (it steps from where it stood onto the ring beside the spaces, as big as one alone, and at the end aside
      // to its place among the others there: stride.ts lineAt)
      const [x0, y0] = xy(angleOf(from), RT);
      const lead = { x: here.x - x0, y: here.y - y0, k: here.k };
      const w = walksRef.current?.[tk.seat];
      const fly = straightRef.current?.[tk.seat];
      const straight = fly !== undefined && fly > now - 4000;
      if (w?.via !== undefined && w.via !== tk.at && w.via !== from) {
        // Walked to where the throw took it, in step, then sent straight on from there (to Immigration):
        // the walk, a moment on the space, then the flight over the middle.
        const d1 = shortWay(w.via - from);
        const d2 = shortWay(tk.at - w.via);
        const start = w.start > now - 4000 ? w.start : now;
        if (was) setOff.current.set(tk.seat, { spot: was, till: start + w.per * Math.abs(d1) + SENT_ON_MS + STRAIGHT_MS });
        moves.push({ seat: tk.seat, from, delta: d1, el, fan: 0, ring: RT, own, start, per: w.per, pressed: 0, straight: false, lead });
        if (d2) moves.push({ seat: tk.seat, from: w.via, delta: d2, el, fan, ring, own, start: Math.max(now, start + w.per * Math.abs(d1) + SENT_ON_MS), per: STRAIGHT_MS / Math.abs(d2), pressed: 0, straight: true, lead: { x: 0, y: 0, k: 1 } });
        continue;
      }
      // (a beat we know of: the walk starts when the thrower's does, a space at its pace; otherwise now)
      // (a flight the board couldn't show as it set off, under a move's camera, sets off now)
      const start = straight ? Math.max(fly!, now) : w && w.start > now - 4000 ? w.start : now;
      const per = straight ? STRAIGHT_MS / Math.abs(delta) : w ? w.per : perSpace(Math.abs(delta), 1);
      if (was) setOff.current.set(tk.seat, { spot: was, till: start + per * Math.abs(delta) });
      moves.push({ seat: tk.seat, from, delta, el, fan, ring, own, start, per, pressed: 0, straight, lead });
    }
    onWay.current.clear();
    if (!moves.length && !asides.length) return;
    // Publish the line while the dice are still in the air, so a traveler can step onto it.
    // Only the first part of a walk followed by a flight goes round the ring.
    const lines = moves.map(({ seat, from, delta, start, per, fan, ring, straight }) => {
      if (straight) return;
      const line = { from, delta, start, per, mid: RT, fan, ring };
      stage.walks.set(seat, line);
      return line;
    });
    const release = (i: number) => {
      const { seat } = moves[i];
      if (lines[i] && stage.walks.get(seat) === lines[i]) stage.walks.delete(seat);
    };
    // A hop to each space: up and stretched a little in the air, its shadow staying on the board and
    // shrinking under it, and squashed onto its feet as it lands (on each space, and after the last).
    const partsOf = (el: SVGGElement) => ({ token: el.querySelector<SVGGElement>(".token"), shadow: el.querySelector<SVGEllipseElement>(".token > ellipse") });
    const parts = moves.map((m) => partsOf(m.el));
    const asideParts = asides.map((m) => partsOf(m.el));
    let raf = 0;
    // (they close up once the one that goes has set off: while it waits for the dice it still stands among them.
    // And by the frames that are drawn, not by the clock: a throw is just when a slow big screen draws none for
    // a moment, and they'd be over there before anybody saw them go)
    const free = moves.length ? Math.min(...moves.map((m) => m.start)) : 0;
    waiting.current = { till: moves.length && asides.length ? free : 0, spots: stood.current?.spots };
    const ends = moves.map((m) => m.start + m.per * Math.abs(m.delta));
    const looks = ahead ? [...(asides.length ? [free] : []), ...ends].map((t) => window.setTimeout(inFront, Math.max(0, t - now) + 5)) : [];
    // (and by the clock, a moment after they should be: a page that draws no frames for now, a phone put aside or
    // a big screen too busy, has everybody in place all the same)
    const by = Math.max(...ends, ...asides.map((m) => Math.max(now, free) + m.ms)) + 400;
    const settle = window.setTimeout(() => {
      if (!asides.every((m) => m.done) || !moves.every((m) => m.pressed)) {
        cancelAnimationFrame(raf);
        stepped = Infinity;
        step(performance.now());
      }
      if (ahead) inFront();
    }, by - now);
    let stepped = 0;
    let last = 0;
    const frame = (now: number) => {
      stepped += last && now > free ? Math.min(100, now - last) : 0;
      last = now;
      step(now);
    };
    const step = (now: number) => {
      let going = false;
      const k = standRef.current;
      const up = standTf(k);
      moves.forEach((m, i) => {
        const dur = Math.max(1, m.per * Math.abs(m.delta));
        const e = now - m.start;
        // (a flight that waits for its walk: the walk has the token till then)
        if (m.straight && e < 0) {
          going = true;
          return;
        }
        const p = Math.max(0, Math.min(1, e / dur));
        if (e < dur + HOP.land) going = true;
        // (`left`: how much is left of the way over from where it stood; `near`: how much it has of the way to
        // where it will stand)
        let x: number, y: number, air: number, hop: number, since: number, land: number, left: number, near: number;
        if (m.straight) {
          // (straight over the middle, easing off and in, high up in the air between)
          const q = inOut(p);
          left = 1 - q;
          near = q;
          const [x0, y0] = xy(angleOf(m.from), RT);
          const [x1, y1] = xy(angleOf(m.from + m.delta) + m.fan, m.ring);
          x = x0 + (x1 - x0) * q;
          y = y0 + (y1 - y0) * q;
          air = p > 0 && p < 1 ? Math.sin(Math.PI * p) : 0;
          hop = air * STRAIGHT_HOP;
          since = p >= 1 ? e - dur : Infinity;
          land = HOP.land;
        } else {
          const at = m.from + m.delta * p;
          const done = Math.abs(m.delta) * p;
          const u = done - Math.floor(done);
          air = p > 0 && p < 1 ? Math.sin(Math.PI * u) : 0;
          hop = air * HOP.h;
          // (since it last landed: on a space on the way, a quick push off it; on the last one, settling)
          since = p >= 1 ? e - dur : done >= 1 ? u * m.per : Infinity;
          land = p >= 1 ? HOP.land : Math.min(HOP.land, 0.15 * m.per);
          const line = lineAt({ ...m, mid: RT }, done);
          near = line.near;
          left = line.left;
          [x, y] = xy(angleOf(at) + line.fan, line.ring);
        }
        const squash = since < land ? (1 - since / land) * (p >= 1 ? 1 : 0.6) : 0;
        x += m.lead.x * left;
        y += m.lead.y * left;
        const size = (1 + (m.lead.k - 1) * left + (m.own - 1) * near) / m.own;
        m.drawn = { x, y, k: size };
        m.el.dataset.x = x.toFixed(1);
        m.el.dataset.y = y.toFixed(1);
        m.el.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(-rot.current).toFixed(2)}) translate(0 ${(-hop).toFixed(1)})${up}`);
        const { token, shadow } = parts[i];
        const feet = Number(shadow?.getAttribute("cy") ?? 0);
        // (a 3D toy is as big as its token says: it waits among the others as big as it was)
        if (!ahead && token) token.dataset.k = String(e < 0 ? m.lead.k : m.own);
        if (token) {
          const sx = (1 + 0.12 * squash - 0.05 * air) * size;
          const sy = (1 - 0.14 * squash + 0.07 * air) * size;
          if (Math.abs(sx - 1) + Math.abs(sy - 1) < 0.002) token.removeAttribute("transform");
          else token.setAttribute("transform", `translate(0 ${feet.toFixed(1)}) scale(${sx.toFixed(3)} ${sy.toFixed(3)}) translate(0 ${(-feet).toFixed(1)})`);
        }
        if (shadow) {
          if (hop < 0.05) shadow.removeAttribute("transform");
          else shadow.setAttribute("transform", `translate(0 ${(hop / k + feet).toFixed(1)}) scale(${(1 - 0.35 * air).toFixed(3)}) translate(0 ${(-feet).toFixed(1)})`);
        }
        // (its own hop on the spot waits while it walks)
        if (e < dur + HOP.land) m.el.dataset.walking = "";
        else delete m.el.dataset.walking;
        // The space it lands on gives under it (not if it landed a while ago, this screen joining late).
        // Only the last: another team's hops come often on a phone, and each press draws the board
        // again; a move's own walk presses every space (ui/Ride.tsx).
        const steps = Math.abs(m.delta);
        if (p >= 1 && !m.pressed) {
          release(i);
          m.pressed = steps;
          if (now - (m.start + steps * m.per) < 300) pressSpace(svgRef.current, (((m.from + m.delta) % BOARD.length) + BOARD.length) % BOARD.length, true);
        }
      });
      asides.forEach((m, i) => {
        if (m.done) return;
        const { token, shadow } = asideParts[i];
        // (a 3D toy stands where its token says, and as big: there till they're let go)
        if (!ahead) {
          m.done = now >= free;
          going ||= !m.done;
          const { x, y, k } = m.done ? m.spot : m.was;
          m.el.dataset.x = x.toFixed(1);
          m.el.dataset.y = y.toFixed(1);
          if (token) token.dataset.k = String(k);
          return;
        }
        const p = Math.min(1, stepped / m.ms);
        if (p >= 1) {
          m.done = true;
          onWay.current.delete(m.seat);
          token?.removeAttribute("transform");
          shadow?.removeAttribute("transform");
          return;
        }
        going = true;
        const left = 1 - inOut(p);
        const at = { x: m.by.x * left, y: m.by.y * left, k: 1 + (m.by.k - 1) * left };
        onWay.current.set(m.seat, at);
        // (on its space's own upright drawing, so in the screen's directions, not the turned table's)
        const a = (rot.current * Math.PI) / 180;
        const feet = Number(shadow?.getAttribute("cy") ?? 0);
        const hop = m.h * Math.sin(Math.PI * p);
        const x = at.x * Math.cos(a) - at.y * Math.sin(a);
        const y = (at.x * Math.sin(a) + at.y * Math.cos(a) - hop) / k;
        token?.setAttribute("transform", `translate(${x.toFixed(1)} ${(y + feet).toFixed(1)}) scale(${at.k.toFixed(3)}) translate(0 ${(-feet).toFixed(1)})`);
        shadow?.setAttribute("transform", `translate(0 ${(hop / k / at.k).toFixed(1)})`);
      });
      if (going) raf = requestAnimationFrame(frame);
    };
    // (straight away, before the board is painted: a token waiting for the thrower's beat stays put)
    step(performance.now());
    return () => {
      cancelAnimationFrame(raf);
      for (const t of [...looks, settle]) clearTimeout(t);
      // (cut short: nothing left squashed or in the air, and each token where the board has it now,
      // `data-hx`, `data-hy`: left part of the way, it stayed there till the board moved it again, as
      // a flat token, and as a 3D traveler reading where it stands from it)
      const up = standTf(standRef.current);
      for (const { token, shadow } of [...parts, ...asideParts]) {
        token?.removeAttribute("transform");
        shadow?.removeAttribute("transform");
      }
      if (!ahead) {
        // (those still waiting too: where the board has them now, `data-hk` as big)
        for (const { el } of [...asides, ...moves]) {
          const { hx, hy, hk } = el.dataset;
          const token = el.querySelector<SVGGElement>(".token");
          if (token && hk) token.dataset.k = hk;
          if (hx) el.dataset.x = hx;
          if (hy) el.dataset.y = hy;
        }
      }
      moves.forEach((m, i) => {
        release(i);
        delete m.el.dataset.walking;
        // (part of the way there: the drawn board's goes on from where it is)
        const to = spots.get(m.seat);
        if (ahead && to && m.drawn) onWay.current.set(m.seat, { x: m.drawn.x - to.x, y: m.drawn.y - to.y, k: m.drawn.k });
        const { hx, hy } = m.el.dataset;
        if (hx === undefined || hy === undefined || !m.el.isConnected) return;
        m.el.dataset.x = hx;
        m.el.dataset.y = hy;
        m.el.setAttribute("transform", `translate(${hx} ${hy}) rotate(${(-rot.current).toFixed(2)})${m.el.dataset.stand !== undefined ? up : ""}`);
      });
    };
  }, [posKey, reduced]);
  useLayoutEffect(() => {
    stood.current = { key: spotsKey, spots };
  }, [spotsKey]);

  // Life on the board between moves: now and then one token looks round or bobs, and a hotel's sign
  // (or a city's owner mark) catches the light. One at a time, for a second, so a phone draws only
  // that small part of the board again; never during a move, with the page hidden, or reduced motion.
  useEffect(() => {
    if (reduced) return;
    let beat = 0;
    const pick = <T,>(xs: T[]): T | undefined => xs[Math.floor(Math.random() * xs.length)];
    const id = setInterval(() => {
      const g = ref.current;
      if (!g || ridingRef.current || document.hidden) return;
      beat += 1;
      if (beat % 2) {
        const hop = pick(Array.from(g.querySelectorAll<SVGGElement>(".token:not(.now):not(.ridden) > .hop")));
        if (!hop || hop.dataset.idle) return;
        hop.dataset.idle = Math.random() < 0.5 ? "bob" : "look";
        setTimeout(() => delete hop.dataset.idle, 1_400);
      } else {
        const hotels = Array.from(g.querySelectorAll<SVGGElement>(".bldg.hotel"));
        const lit = pick(hotels.length ? hotels : Array.from(g.querySelectorAll<SVGGElement>(".owned")));
        if (!lit || lit.dataset.glint !== undefined) return;
        lit.dataset.glint = "";
        setTimeout(() => delete lit.dataset.glint, 1_500);
      }
    }, 2_400);
    return () => clearInterval(id);
  }, [reduced]);

  // Owner marks and buildings already there when the board first draws stay still; new ones come in.
  // For each city, how many buildings stand on it and how many stood before the latest was built
  // (`Buildings`' `from`): selling one makes nothing new (it sinks: `gone`), building again does; a
  // hotel sold back to houses puts them all up anew. A city mortgaged since then turns its owner's
  // chip face down (`flipped`). A city that changed hands since (a trade, a team gone broke to
  // another) turns its chip over to its new owner (`hand`), one after another; one gone back to the
  // bank (a team gone broke to it) has its chip lift off and fly into the middle of the board (`off`).
  const born = useRef<{
    owned: Set<number>;
    built: Map<number, { n: number; from: number }>;
    gone: Map<number, Gone>;
    stillMort: Set<number>;
    chips: Map<number, Chip>;
    hand: Map<number, Moved>;
    off: Map<number, Moved>;
    broke: Set<number>;
    /** What has just come in and isn't at rest yet ("o5": the chip on space 5; "b5": its buildings), and when it is. */
    rest: Map<string, number>;
    k: number;
  } | null>(null);
  born.current ??= {
    owned: new Set(marks.flatMap((m, at) => (m?.owner ? [at] : []))),
    built: new Map(marks.flatMap((m, at) => (m?.houses ? [[at, { n: m.houses, from: m.houses }] as const] : []))),
    gone: new Map(),
    stillMort: new Set(marks.flatMap((m, at) => (m?.mortgaged ? [at] : []))),
    chips: new Map(marks.flatMap((m, at) => (m?.owner ? [[at, { color: m.owner.color, letter: m.owner.letter }] as const] : []))),
    hand: new Map(),
    off: new Map(),
    broke: new Set((fallen ?? []).map((f) => f.key)),
    rest: new Map(),
    k: 0,
  };
  const { owned, built, gone, stillMort, chips, hand, off, broke, rest } = born.current;
  // (a team gone broke this time: its cities go once its token has fallen)
  const nowMs = performance.now();
  const breaking = (fallen ?? []).find((f) => !broke.has(f.key));
  const wait = breaking ? Math.max(0, (breaking.start - nowMs) / 1000) + BROKE_GO : 0;
  for (const f of fallen ?? []) broke.add(f.key);
  for (const list of [hand, off]) for (const [at, x] of list) if (nowMs - x.t > 6000) list.delete(at);
  let handed = 0;
  let lifted = 0;
  marks.forEach((m, at) => {
    if (!m?.owner) owned.delete(at);
    if (!m?.mortgaged) stillMort.delete(at);
    const had = chips.get(at);
    if (m?.owner) {
      if (had && had.color !== m.owner.color) hand.set(at, { ...had, key: ++born.current!.k, i: handed++, wait, t: nowMs });
      chips.set(at, { color: m.owner.color, letter: m.owner.letter });
      off.delete(at);
    } else if (had) {
      chips.delete(at);
      hand.delete(at);
      off.set(at, { ...had, key: ++born.current!.k, i: lifted++, wait, t: nowMs });
    }
    const n = m?.houses ?? 0;
    const was = built.get(at) ?? { n: 0, from: 0 };
    if (n === was.n) return;
    built.set(at, { n, from: n > was.n ? was.n : was.n >= 5 && n > 0 ? 0 : n });
    if (n < was.n) gone.set(at, { was: was.n, n, key: ++born.current!.k });
    else gone.delete(at);
    rest.delete(`b${at}`);
  });
  // Once it's come to rest, what came in is like what was there: the sparks, the dust and the big one it came up as are
  // taken off the board. (Left on it, done and unseen, they were 300 elements an hour into a game, each still a
  // finished animation for the browser to look after.)
  const atRest = (key: string, fresh: boolean, ms: number, done: () => void) => {
    const when = rest.get(key);
    if (!fresh) rest.delete(key);
    else if (when === undefined) rest.set(key, nowMs + ms);
    else if (when <= nowMs) {
      rest.delete(key);
      done();
    }
  };
  marks.forEach((m, at) => {
    atRest(`o${at}`, !!m?.owner && !owned.has(at), REST.chip, () => owned.add(at));
    const b = built.get(at);
    atRest(`b${at}`, !!b && (b.from < b.n || gone.has(at)), REST.built, () => {
      built.set(at, { n: b!.n, from: b!.n });
      gone.delete(at);
    });
  });
  const [, settle] = useState(0);
  const nextRest = rest.size ? Math.min(...rest.values()) : null;
  useEffect(() => {
    if (nextRest === null) return;
    // (not in the middle of a move: the board isn't drawn again while a token walks on it)
    let id = 0;
    const look = () => void (ridingRef.current ? (id = window.setTimeout(look, 400)) : settle((x) => x + 1));
    id = window.setTimeout(look, Math.max(0, nextRest - performance.now()) + 30);
    return () => clearTimeout(id);
  }, [nextRest]);

  // (one lying face down, mortgaged, turns over face down: art.css)
  const handedOver = (at: number) => !reduced && hand.has(at);
  // Keep Preact from also writing a new transform on every hidden label at the
  // handoff after a ride. The turning group still follows the table for taps.
  const labelTurn = useRef(rot.current);
  if (!stage.print || stage.print.svg !== svgRef.current) labelTurn.current = rot.current;
  const r = rot.current;
  const label = labelTurn.current;
  const stand = standOf(lean);
  const held: Record<string, Held> = {};
  marks.forEach((m, at) => {
    const city = m?.owner && CITY_AT[at];
    if (city) held[city.id] = { color: m!.owner!.color, down: !!m!.mortgaged };
  });
  // (one having its New Year stands on its island, whoever has it, or nobody)
  if (year?.on) for (const id of year.cities) held[id] ??= { color: "#ffc95c" };
  // (how the table comes to rest, for what stands on the islands: the nearer to the viewer, the further in front)
  const lies = focusAt - angleOf(focus);
  // (one is sent on, and this is the first it's drawn since: they're still where they stood)
  const before = !reduced && tokens.some((tk) => tk.seat !== riding && (shown.current.get(tk.seat) ?? tk.at) !== tk.at) ? stood.current?.spots : undefined;

  return (
    <>
    {/* (the islands, under the board: they show through its middle once they're in) */}
    {map && <img ref={mapRef} class={`islesmap${mapOn ? " on" : ""}`} src={file("flat/isles.webp")} onLoad={() => setMapOn(true)} style={{ transform: `rotate(${r.toFixed(2)}deg)` }} alt="" aria-hidden="true" />}
    {/* (planes between the cities been to, and lit windows: over the islands, under the board) */}
    {map && mapOn && (
      <MapLife
        layer={lifeRef}
        visited={visited ?? []}
        glows={marks.flatMap((m, at) => (m?.houses && CITY_AT[at] ? [{ city: CITY_AT[at]!.id, hotel: m.houses >= 5 }] : []))}
        reduced={reduced}
        busy={() => ridingRef.current}
        rot={r}
      />
    )}
    <svg
      ref={svgRef}
      class={`${cls ?? "roundboard"}${riding !== undefined && riding !== null ? " riding" : ""}${map && mapOn ? " map-on" : ""}`}
      viewBox="-500 -500 1000 1000"
      overflow="visible"
      role="img"
      aria-label="board"
    >
      <BoardDefs />
      <g ref={cam}>
      {/* The board is a thing on a table: its shadow on the table, and its edge under its face (seen
          as it leans back, a little more when it does). */}
      <path class="board-shadow" d={ring(RO + 24, RO - 40)} transform={`translate(0 ${lean ? 26 : 14})`} fill="url(#rb-shadow)" fill-rule="evenodd" aria-hidden="true" />
      <path class="board-edge" d={ring(RO + 8, RMAP - 2)} transform={`translate(0 ${lean ? EDGE.lean : EDGE.flat})`} fill="url(#rb-edge)" fill-rule="evenodd" aria-hidden="true" />
      <circle class="rim" r={RO + 8} fill="var(--board-rim)" />
      {/* (the same as a ring, its middle open to the islands under the board, once they're in) */}
      <path class="rim-ring" d={`M${-RO - 8} 0a${RO + 8} ${RO + 8} 0 1 0 ${2 * (RO + 8)} 0a${RO + 8} ${RO + 8} 0 1 0 ${-2 * (RO + 8)} 0M${-RMAP + 2} 0a${RMAP - 2} ${RMAP - 2} 0 1 0 ${2 * (RMAP - 2)} 0a${RMAP - 2} ${RMAP - 2} 0 1 0 ${-2 * (RMAP - 2)} 0Z`} fill="var(--board-rim)" fill-rule="evenodd" />
      <g ref={ref} transform={`rotate(${r})`}>
        <RouteMap r={RMAP} flight={flight} held={held} reduced={reduced} turned={() => rot.current} rot={r} lies={lies} stand={stand} pictures={pictures} />
        {BOARD.map((sp, at) => {
          const city = CITY_AT[at];
          const group = city ? GROUPS.find((g) => g.id === city.group)! : null;
          const mark = marks[at];
          const deg = angleOf(at);
          const corner = CORNER[sp.k];
          const [lx, ly] = xy(deg, RL);
          const [mx, my] = xy(deg, RM);
          const [bx, by] = xy(deg, (RO + RB) / 2);
          return (
            <g key={at} data-at={at} class={`sp k-${sp.k}${at === active ? " active" : ""}${mark?.mortgaged ? " mort" : ""}`} onClick={onPick ? () => onPick(at) : undefined}>
              <path d={wedge(at, corner ? RO + 6 : RO)} class={corner ? "wedge corner-w" : "wedge"} style={group ? { fill: TINT[group.id] } : undefined} />
              {/* (a space a question is about glows gold under what's on it: AimMarks) */}
              {aim?.spaces.includes(at) && (
                <path
                  key={aim.key}
                  class={`aim-glow${aim.spaces[0] === at ? " main" : ""}${aim.flash ? " flash" : ""}`}
                  style={aim.flash ? { "--flash": `${aim.flash}ms` } : undefined}
                  d={wedge(at, corner ? RO + 6 : RO)}
                  aria-hidden="true"
                />
              )}
              {group && <path d={band(at)} fill={group.color} />}
              {group && (
                <Up x={bx} y={by} rot={label}>
                  <path d={shapePath(group.shape, 10)} fill="var(--board-paper)" stroke="rgba(0,0,0,.35)" stroke-width="1.5" />
                </Up>
              )}
              {city ? (
                <Up x={lx} y={ly} rot={label}>
                  {lang === "zh" ? (
                    <path class="code zh" d={ZH_PATH[city.id]} aria-hidden="true" />
                  ) : (
                    <path class="code" d={CODE_PATH[city.id]} aria-hidden="true" />
                  )}
                </Up>
              ) : corner ? (
                <Up x={lx} y={ly} rot={label}>
                  <SpaceGlyph name={CORNER[sp.k]} x={-22} y={-22} size={44} color="var(--corner-ink)" width={3} />
                </Up>
              ) : (
                <Up x={lx} y={ly} rot={label}>
                  <SpaceGlyph name={glyphName(at)} x={-17} y={-17} size={34} color="var(--board-ink-2)" width={2.6} />
                </Up>
              )}
              {mark?.houses || gone.has(at) ? (
                <Buildings
                  at={at}
                  n={mark?.houses ?? 0}
                  from={reduced ? (mark?.houses ?? 0) : (built.get(at)?.from ?? 0)}
                  rot={label}
                  stand={stand}
                  gone={reduced ? undefined : gone.get(at)}
                />
              ) : null}
              {/* (what lies at the Transit Lounge: world3d/pot.ts has the 3D board's) */}
              {sp.k === "lounge" && pot !== null && pot !== undefined && (
                <Up x={xy(deg, 446)[0]} y={xy(deg, 446)[1]} rot={r} stand={stand}>
                  <PotHeap key={pot} amount={pot} />
                </Up>
              )}
              {worldMark?.at === at && (
                <>
                  {worldMark.id === "meteor" && (
                    <Up x={xy(deg, RBLD)[0]} y={xy(deg, RBLD)[1]} rot={r}>
                      <g class="crater" aria-hidden="true">
                        <ellipse rx="22" ry="10" />
                        <ellipse class="crater-in" rx="13" ry="5.5" cy="1.5" />
                      </g>
                    </Up>
                  )}
                  <Up x={xy(deg, RN)[0]} y={xy(deg, RN)[1]} rot={r} stand={stand}>
                    <g class={`world-tag wt-${worldMark.id}`}>
                      <rect x={-34} y={-14} width="68" height="28" rx="6" />
                      <text y="7">{worldMark.tag}</text>
                    </g>
                  </Up>
                </>
              )}
              {mark?.news && worldMark?.at !== at && (
                <Up x={xy(deg, RN)[0]} y={xy(deg, RN)[1]} rot={r} stand={stand}>
                  <g class="pop board-news">
                    <rect x={-24} y={-13} width="48" height="26" rx="13" />
                    {NEWS_PATH[mark.news] ? (
                      <path class="tag" d={NEWS_PATH[mark.news]} />
                    ) : (
                      <text y="6" text-anchor="middle">
                        {mark.news}
                      </text>
                    )}
                  </g>
                </Up>
              )}
              {mark?.owner && (
                <Up x={mx} y={my} rot={label}>
                  {/* A city just bought: the owner's mark comes down like a stamp, and the ink spreads. */}
                  {/* (a chip on the board: its shadow under it) */}
                  <ellipse class={owned.has(at) ? "om-shadow" : "om-shadow fresh"} rx="18" ry="17" cy="3.5" />
                  {!owned.has(at) && <circle class="stamp-ring" r="17" stroke={mark.owner.color} />}
                  {!owned.has(at) && <Burst color={mark.owner.color} />}
                  <g class={owned.has(at) ? "owned" : "owned stamp-in"}>
                    {handedOver(at) ? (
                      // (changed hands since the board drew: the chip turns over, the old owner's face to the new one's)
                      <g key={hand.get(at)!.key} class="om hand" style={{ "--team": mark.owner.color, "--from": hand.get(at)!.color, "--i": hand.get(at)!.i, "--wait": `${hand.get(at)!.wait.toFixed(2)}s` }}>
                        <circle r="17" fill={mark.owner.color} stroke="var(--board-paper)" stroke-width="3" />
                        <path class="owner was" d={OWNER_PATH[hand.get(at)!.letter]} />
                        <path class="owner now" d={OWNER_PATH[mark.owner.letter]} />
                      </g>
                    ) : (
                      // (mortgaged since the board drew: the chip turns face down, as a deed card does)
                      <g class={mark.mortgaged && !stillMort.has(at) ? "om flip" : "om"} style={{ "--team": mark.owner.color }}>
                        <circle r="17" fill={mark.owner.color} stroke="var(--board-paper)" stroke-width="3" />
                        <path class="owner" d={OWNER_PATH[mark.owner.letter]} />
                      </g>
                    )}
                  </g>
                </Up>
              )}
            </g>
          );
        })}
        {/* (the lacquer on the colour bands round the edge, catching the light) */}
        <path class="board-gloss" d={GLOSS_D} fill="url(#rb-gloss)" aria-hidden="true" />
        {/* (a space a token steps on lights for a moment: pressSpace draws in here) */}
        <g class="presses" aria-hidden="true" />
        {/* (the spaces a question in play is about, and the path to the one it's most about) */}
        {aim && <AimMarks key={aim.key} aim={aim} />}
        {/* (a full set just made: its spaces light up one after another, then together) */}
        {!reduced &&
          lit?.map((l) => (
            <g key={l.key} class={`set-lit${l.late ? " late" : ""}`} style={{ "--c": l.color }} aria-hidden="true">
              {l.spaces.map((at, i) => (
                <path key={at} d={wedge(at)} style={{ "--i": i }} />
              ))}
            </g>
          ))}
        {/* (one list, keyed by seat: a token that moves to another space keeps its drawing, which walks) */}
        {tokens
          .map((tk) => ({ tk, slot: spots.get(tk.seat)! }))
          // (the nearer to the viewer, the further in front)
          .sort((a, b) => layer(a.tk.seat, spots, before) - layer(b.tk.seat, spots, before))
          .map(({ tk, slot }) => {
            const { x, y } = slot;
            const s = tokenScale * slot.k;
            const now = (turn === undefined ? tk.at === active : tk.seat === turn) && tk.mood !== "sad";
            const shared = tokens.some((o) => o.at === tk.at && o.seat !== tk.seat);
            return (
              <Up key={tk.seat} x={x} y={y} rot={r} stand={stand} extra={{ "data-seat": tk.seat, "data-kind": tk.kind, "data-ring": slot.ring.toFixed(1), "data-hx": x.toFixed(1), "data-hy": y.toFixed(1), "data-hk": slot.k }}>
                <g class={`token${now ? " now" : ""}${tk.seat === riding ? " ridden" : ""}`} data-k={slot.k}>
                  <ellipse cx="0" cy={(45 * s).toFixed(1)} rx={(38 * s).toFixed(1)} ry={(12 * s).toFixed(1)} fill="rgba(0,0,0,.18)" />
                  <g class="hop">
                    <g transform={`translate(${(-ART_X * s).toFixed(1)} ${(-ART_Y * s).toFixed(1)}) scale(${s.toFixed(3)})`}>
                      {/* A new mood plays its reaction once (a new animation name restarts it): a jump for
                          good news, a shake for a bill… */}
                      <g class={`react r-${tk.mood ?? "idle"}`}>
                        <CharacterArt kind={tk.kind} mood={tk.mood} />
                      </g>
                    </g>
                    {/* Sharing a space: the team's letter at its shoulder, as on the cities it owns. */}
                    {shared && tk.badge && (
                      <g class="tk-badge" transform={`translate(${(40 * s).toFixed(1)} ${(-46 * s).toFixed(1)})`}>
                        <circle r="15" fill={tk.badge.color} stroke="var(--board-paper)" stroke-width="2.5" />
                        <path class="owner" d={OWNER_PATH[tk.badge.letter]} transform="scale(0.88)" />
                      </g>
                    )}
                  </g>
                </g>
              </Up>
            );
          })}
        {/* (a team gone broke: its token tips over where it stood, and fades) */}
        {!reduced &&
          fallen?.map((f) => {
            // (its token walks there first: ui/Board.tsx keeps it until then)
            if (nowMs < f.start - 30) return null;
            const [x, y] = xy(angleOf(f.at), RT);
            const s = tokenScale;
            const feet = 45 * s;
            return (
              <Up key={`fall${f.key}`} x={x} y={y} rot={r} stand={stand} extra={{ "data-fallen": f.seat }}>
                <g class="token fallen" aria-hidden="true">
                  <ellipse class="fall-shadow" cx="0" cy={feet.toFixed(1)} rx={(38 * s).toFixed(1)} ry={(12 * s).toFixed(1)} fill="rgba(0,0,0,.18)" />
                  {/* (it tips over on its feet: turned about them) */}
                  <g transform={`translate(0 ${feet.toFixed(1)})`}>
                    <g class="fall">
                      <g transform={`translate(${(-ART_X * s).toFixed(1)} ${(-ART_Y * s - feet).toFixed(1)}) scale(${s.toFixed(3)})`}>
                        <CharacterArt kind={f.kind} mood="sad" />
                      </g>
                    </g>
                  </g>
                </g>
              </Up>
            );
          })}
        {/* (a city gone back to the bank: its chip lifts off and flies into the middle, the bank) */}
        {!reduced &&
          [...off].map(([at, o]) => {
            const [x, y] = xy(angleOf(at), RM);
            // (the way to the middle in the chip's own upright frame: it's turned back by the table's angle)
            const a = (r * Math.PI) / 180;
            const dx = -x * Math.cos(a) + y * Math.sin(a);
            const dy = -x * Math.sin(a) - y * Math.cos(a);
            return (
              <Up key={`off${o.key}`} x={x} y={y} rot={r}>
                <g class="chip-off" style={{ "--dx": `${dx.toFixed(1)}px`, "--dy": `${dy.toFixed(1)}px`, "--i": o.i, "--wait": `${o.wait.toFixed(2)}s` }} aria-hidden="true">
                  <circle r="17" fill={o.color} stroke="var(--board-paper)" stroke-width="3" />
                  <path class="owner" d={OWNER_PATH[o.letter]} />
                </g>
              </Up>
            );
          })}
        {/* (a building just put up comes up out of the ground big, over everything, then settles to its size) */}
        {!reduced &&
          [...built].flatMap(([at, b]) =>
            b.from < b.n && !gone.has(at) ? [<BuildFx key={`${at}:${b.from}:${b.n}`} at={at} n={b.n} from={b.from} rot={r} stand={stand} />] : [],
          )}
        {/* (a city sold at auction, a team gone broke: a stamp on the space for a moment, upright; a sale's
            is struck by the auctioneer's gavel as it comes down) */}
        {fx?.map((f) => {
          const [x, y] = xy(angleOf(f.at), RM);
          return (
            <Up key={f.id} x={x} y={y} rot={r}>
              <g class={`fx-stamp fx-${f.kind}`} style={{ "--c": f.color }} aria-hidden="true">
                <rect x="-38" y="-17" width="76" height="34" rx="7" />
                <text y="8.5">{f.label}</text>
              </g>
              {f.kind === "sold" && !reduced && <Gavel />}
            </Up>
          );
        })}
        {/* (a world event as it comes: over the map, or on its city) */}
        {worldFx && !reduced && <WorldMoment key={worldFx.id} kind={worldFx.kind} at={worldFx.at} rot={r} />}
        {year && pictures && !reduced && <YearFires key={year.key} fx={year} rot={r} stand={stand} />}
      </g>
      {/* (the lamp over the table: its light falls from the top left, where the board doesn't turn) */}
      <circle class="board-lamp" r={RO + 8} fill="url(#rb-lamp)" aria-hidden="true" />
      </g>
      {center}
    </svg>
    </>
  );
}
