// The board's 3D layer: toy travelers standing on the board in real light (world3d/main.ts, built on
// its own as world3d.js and loaded only here). It draws over the board, under everything else, with the
// board's own camera; the board's 2D tokens hide while it shows (`.w3d` on the board's frame), and come
// back whenever it can't: no WebGL, motion reduced, the setting off, a flat board, a slow phone, or a
// file that didn't load. The 2D tokens stay in the page either way: they're where the 3D layer reads
// where everyone stands and how they feel.
import { useEffect, useLayoutEffect, useRef } from "preact/hooks";
import type { RefObject } from "preact";
import type {
  BuildingIn,
  FrameIn,
  RideIn,
  TokenIn,
  WorldApi,
  mountWorld,
} from "../world3d/main";
import type { OwnerIn } from "../world3d/pins";
import { dayDuring } from "../world3d/year";
import { CLAIM, type ClaimIn } from "../world3d/claim";
import type { RainIn } from "../world3d/fall";
import { dropLook } from "../../room/drop";
import { DICE_LOOKS, type DiceLook } from "../diceLooks";
import type { DiceIn } from "../world3d/dice";
import type { DrawIn } from "../world3d/cards";
import { RBLD, angleOf, xy, type Rig } from "../art/RoundBoard";
import { BOARD, CITY_AT, LOUNGE } from "../../engine";
import { lightDevice } from "../device";
import { FLY_MS, type Flight } from "../art/RouteMap";
import { file } from "../base";
import { SLOW_KEY, keepAnyway } from "./want3d";
import { CAM } from "./Ride";
import { goneAt } from "./claim";
import { dropTime } from "./falling";
import { planMove, withTimes, type RidePlan } from "./ridePlan";
import { stage } from "./stage3d";
import { OWNER_PATH } from "../art/boardType";
import { TEAM_COLORS, TEAM_LETTERS } from "./common";
import { getLang } from "../i18n";
import { FrameLog, TELL } from "./frames";
import { reactionsNow } from "../reactions";
import { reportFrames } from "../report";
import { getState, serverNow } from "../store";
import type { DanceView, TeamView } from "../../room/protocol";

type WorldModule = { mountWorld: typeof mountWorld };
let loading: Promise<WorldModule> | null = null;
export function loadWorld(): Promise<WorldModule> {
  loading ??= new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = file("world3d.js");
    s.async = true;
    const fail = (why: string) => {
      loading = null;
      s.remove();
      reject(new Error(why));
    };
    s.onload = () => {
      const m = (window as unknown as { BeenThereWorld?: WorldModule })
        .BeenThereWorld;
      if (m) resolve(m);
      else fail("world3d.js loaded without the world");
    };
    s.onerror = () => fail("world3d.js failed to load");
    document.head.appendChild(s);
  });
  return loading;
}

/** How new a game is for the islands in its middle to come up out of the sea as the board shows (ms). */
const FRESH = 40_000;
/** (not under a test robot, whose tests look at a board at rest, unless a test asks for it: Board.tsx) */
const opens = !navigator.webdriver || !!(window as unknown as { __w3dOpening?: boolean }).__w3dOpening;
/** Whether the islands come up now: a new game, and this tab hasn't shown it yet. */
function risesNow(startedAt: number): boolean {
  if (!opens || !startedAt || serverNow() - startedAt > FRESH) return false;
  try {
    if (sessionStorage.getItem("bt.isles") === String(startedAt)) return false;
    sessionStorage.setItem("bt.isles", String(startedAt));
  } catch {
    // (private mode: they may come up again on a reload)
  }
  return true;
}

/** How far out on its space a city's landmark stands (board units), and how big it's drawn: past the end
 * of its name (which reaches about 446 out, read across a space at the side of the board) and just in
 * from its set's sign (475), small enough to stand clear of both. */
const LANDMARK = { r: 462, scale: 0.72 };
/** …and where the heap of coins lies on the Transit Lounge's (world3d/pot.ts), board units. */
const POT_AT = xy(angleOf(LOUNGE), 452);
/** An owner's pin stands at the rim of its place, this far in, and this much of the space's width to
 * one side of its middle (where the landmark and the set's sign are). */
const PIN = { r: 479, aside: 0.3 };

/** One turn of the room's day (ms; world3d/room.ts DAY_MS, which the page doesn't load to ask). */
const DAY_MS = 24 * 60_000;

/** Frame times past this (ms, on average over a few seconds) and the 3D layer draws less (fewer pixels,
 * then no shadows: world3d/main.ts QUALITY), and past this with nothing left to give up, it gives way
 * to the 2D board. */
const HEAVY_MS = 30;
const SLOW_MS = 48;
/** The step of quality this visit came down to (sessionStorage), so the next board starts there. */
const QUALITY_KEY = "bt.w3d.q";
/** A frame this long after the last is the browser pausing the page, not counted (ms). */
const PAUSED_MS = 500;
/** Frame times are judged over this long (ms); with no frame the layer didn't draw to compare with, it
 * is asked to hold a few back, and they're waited for this many frames (the layer waits up to 30 for
 * the camera to rest, holds 6, and they're counted the frame after: world3d/main.ts PROBE). */
const WATCH_MS = 4000;
const PROBE_WAIT = 48;
/** This many frames without the drawing say what a frame takes without it, believed for this long (ms). */
const IDLE_FRAMES = 4;
const AMBIENT_MS = 120_000;

/** How far through its day the room is (0 to 1), a game that started at `startedAt` (the server's
 * clock); a test can hold it still (`window.__w3dDay`). */
/** A doubles throw no ride plays: the two knock together this long after they left the hand (ms), in
 * time with the call (ui/Moments.tsx; styles.css --knock-at). */
const TOSS_KNOCK = 980;
/** The latest throw no ride plays (ui/Board.tsx useToss), as the layer's dice want it now. */
function tossNow(): DiceIn | null {
  const s = stage.toss;
  if (!s) return null;
  const t = (serverNow() - s.at) * (s.rate ?? 1);
  return { key: s.key, values: s.values, t, seat: s.seat, knock: s.doubles && t >= TOSS_KNOCK ? t - TOSS_KNOCK : null, sum: s.sum };
}

/** The baggage claim as it is at `now` (performance.now(), ms), for the layer: null before it comes up, and once it's gone. */
function claimIn(now: number): ClaimIn | null {
  const on = stage.claim;
  if (!on) return null;
  const { c, ...look } = on;
  const t = now - c.up;
  const end = goneAt(c);
  if (t < 0 || now >= end) return null;
  const going = now - (end - CLAIM.down);
  return { key: c.key, t, leaving: going > 0 ? going : null, open: c.open.filter((o) => o.at <= t), win: c.win && c.win.at <= t ? { kind: c.win.kind, at: c.win.at } : null, ...look };
}

/** All down and shared out, what's left of a drop goes off the screen after so long, in so long (ms). */
const CLEARS = [260, 440];
/** The drop as it is at `now` (performance.now(), ms), for the layer: null when there's none, and once it's gone. */
function rainIn(now: number): RainIn | null {
  const on = stage.rain;
  if (!on) return null;
  const { d, bursts } = on;
  const going = d.end ? now - d.end.at - CLEARS[0] : -1;
  if (going > CLEARS[1]) return null;
  return { key: d.id, fall: d.fall, look: d.look, t: dropTime(d), leaving: going >= 0 ? going : null, knocks: d.knocks, bursts };
}

/** A test can put a team's dice in the hand (`window.__w3dHand`: its seat; with `__w3dDebug`): a
 * throw is answered at once on a test machine, the hand never seen. */
function heldForTest(): { seat: number } | null {
  const w = window as unknown as { __w3dDebug?: boolean; __w3dHand?: number };
  return w.__w3dDebug && typeof w.__w3dHand === "number" ? { seat: w.__w3dHand } : null;
}

/** A test can set fireworks off (`window.__w3dCheer`: as the layer takes them; with `__w3dDebug`): a
 * set takes a long game to make. */
function cheerForTest(): { key: string; colors: string[]; at: number } | null {
  const w = window as unknown as { __w3dDebug?: boolean; __w3dCheer?: { key: string; colors: string[]; at: number } };
  return w.__w3dDebug && w.__w3dCheer ? w.__w3dCheer : null;
}

/** A test can hold a card's draw at a moment of it (`window.__w3dDraw`: the draw as the layer takes it,
 * `t` and all; with `__w3dDebug`): a draw is over in two seconds, and a test machine may draw one
 * frame in that. */
function drawForTest(): DrawIn | null {
  const w = window as unknown as { __w3dDebug?: boolean; __w3dDraw?: DrawIn };
  return w.__w3dDebug && w.__w3dDraw ? w.__w3dDraw : null;
}

function roomDay(startedAt: number): number {
  const held = (window as unknown as { __w3dDay?: number }).__w3dDay;
  if (typeof held === "number") return held;
  return (Math.max(0, serverNow() - startedAt) % DAY_MS) / DAY_MS;
}

/** One of the board's colours (art/art.css), or `d` if the page has none. */
function cssVar(name: string, d: string): string {
  return getComputedStyle(document.querySelector(".roundboard") ?? document.documentElement).getPropertyValue(name).trim() || d;
}

export function World3D({
  wrap,
  pan,
  view,
  rig,
  scale,
  dance,
  teams,
  flight,
  startedAt,
  big,
  cheer,
  claims,
  drops,
  pot,
  onShown,
  onGone,
  onMiddle,
}: {
  wrap: RefObject<HTMLDivElement>;
  pan: RefObject<HTMLDivElement>;
  view: RefObject<HTMLDivElement>;
  rig: RefObject<Rig | null>;
  scale: number;
  /** Rio's dance in play, if any (the room's: its seat, when the lesson starts and how long it is). */
  dance: DanceView | null;
  /** The room's teams: whose traveler acts out a reaction. */
  teams: TeamView[];
  /** The latest flight, for the islands in the middle. */
  flight: Flight | null;
  /** When the game started (the server's clock): the room's day runs from it (world3d/room.ts). */
  startedAt: number;
  /** The big screen's board: what's read on it is sized for a room. */
  big: boolean;
  /** A set just made (ui/Sets.tsx): fireworks over the middle of the board in these colours (the
   * team's, the set's), from `at` (Date.now() ms: as the set's spaces light up). */
  cheer?: { key: string; colors: string[]; at: number } | null;
  /** This game has baggage claims (the host's switch): the layer gets ready for one. */
  claims?: boolean;
  /** …and drops. */
  drops?: boolean;
  /** What lies at the Transit Lounge as this screen shows it, and the last time it was taken (null: nothing does in
   * this game). */
  pot?: { amount: number; took: number } | null;
  onShown: (on: boolean) => void;
  /** The layer won't be coming after all (its files didn't arrive, the screen is too slow for it). */
  onGone?: () => void;
  /** The islands are there: the flat map steps aside. */
  onMiddle: (on: boolean) => void;
}) {
  const potRef = useRef<{ amount: number; took: number } | null>(null);
  potRef.current = pot ?? null;
  const flightRef = useRef(flight);
  flightRef.current = flight;
  const startedRef = useRef(startedAt);
  startedRef.current = startedAt;
  const onMiddleRef = useRef(onMiddle);
  onMiddleRef.current = onMiddle;
  const danceRef = useRef(dance);
  danceRef.current = dance;
  const teamsRef = useRef(teams);
  teamsRef.current = teams;
  const cheerRef = useRef(cheer);
  cheerRef.current = cheer;
  const canvas = useRef<HTMLCanvasElement>(null);
  const scaleRef = useRef(scale);
  scaleRef.current = scale;
  const shownRef = useRef(onShown);
  shownRef.current = onShown;
  const goneRef = useRef(onGone);
  goneRef.current = onGone;
  // Board also sets the wrapper's class (on-ride, zoom, isles3d) on a render.
  useLayoutEffect(() => {
    if (stage.print && stage.print.svg === rig.current?.svg) wrap.current?.classList.add("printed");
  });
  useEffect(() => {
    const cv = canvas.current;
    const box = wrap.current;
    if (!cv || !box) return;
    let api: WorldApi | null = null;
    let gone = false;
    let ready = false;
    let shown = false;
    let print = false;
    try {
      print = localStorage.getItem("bt.w3d.print") !== "0";
    } catch {
      // Storage unavailable: keep the page's face.
    }
    let printed = false;
    let printWhy = "";
    let paperSvg: SVGSVGElement | undefined;
    const aimStarts = new WeakMap<SVGPathElement, number>();
    const unprint = () => {
      if (!printed) return;
      box.classList.remove("printed");
      if (stage.print && stage.print.svg === paperSvg) {
        delete stage.print;
        const r = rig.current;
        if (r && r.svg === paperSvg) r.turn(r.rotation());
      }
    };
    const size = { w: box.clientWidth, h: box.clientHeight };
    const keep = keepAnyway();
    const sized = new ResizeObserver(() => {
      size.w = box.clientWidth;
      size.h = box.clientHeight;
    });
    sized.observe(box);
    const show = (on: boolean) => {
      if (on === shown) return;
      shown = on;
      if (on && printed && rig.current) {
        paperSvg = rig.current.svg;
        stage.print = { svg: paperSvg, drawn: rig.current.rotation(), presses: [] };
        box.classList.add("printed");
      } else if (!on) unprint();
      shownRef.current(on);
    };
    // (a slow phone: frame times watched once the travelers are up. Frames that followed a drawn frame
    // and frames that followed one the layer held back are counted apart: what a frame takes with the
    // drawing, and without)
    let since = 0;
    let lastT = 0;
    let drawnN = 0;
    let drawnMs = 0;
    let idleN = 0;
    let idleMs = 0;
    // (what a frame takes on this page with nothing drawn, as last seen, and until when that holds)
    let ambient = 0;
    let ambientTill = 0;
    let probing = false;
    let waited = 0;
    let windows = 0;
    // (how smoothly it runs here, counted as it plays and told to the server: ui/frames.ts)
    const log = new FrameLog();
    let level = 0;
    try {
      level = Number(sessionStorage.getItem(QUALITY_KEY)) || 0;
    } catch {
      // (private mode: from the top)
    }
    let told = 0;
    let toldAt = 0;
    const tell = () => {
      const s = log.summary({ q: level, canvas: `${cv.width}x${cv.height}`, print: !print ? "off" : printed ? "on" : `failed ${printWhy}`.trim() });
      if (!s) return;
      told++;
      toldAt = log.frames;
      reportFrames(s.msg, s.detail, s.worst);
    };
    // (leaving, or the phone put down: what's been counted since goes too, if it's enough to say more)
    const leaving = () => {
      if (document.visibilityState === "hidden" && told < TELL.most && log.frames - toldAt >= (told ? TELL.more : TELL.frames)) tell();
    };
    document.addEventListener("visibilitychange", leaving);
    // Ride already supplies the exact position. Read its beat sheet once for the lean and
    // landing, using the dice clock from the same frame (including a tap to skip ahead).
    let plan: RidePlan | null = null;
    let permit: Element | null = null;
    const riding = (now: number): RideIn | null => {
      const r = stage.ride;
      if (!r) {
        plan = permit = null;
        return null;
      }
      const dice = stage.dice;
      if (plan?.seat !== r.seat || (dice && plan.key !== dice.key)) {
        const view = getState().view;
        const move = view && planMove(view, [r.seat], now);
        plan = move ? withTimes(move) : null;
        // A car permit starts after the dice. Its stamp tells us about a skip.
        permit = plan && !plan.rolled ? box.querySelector(".ride") : null;
      }
      if (!plan) return r;
      const t = dice?.t ?? (permit?.classList.contains("landed") ? plan.t.land : now - plan.start);
      for (let i = 0; i < plan.legs.length; i++) {
        const { from, dir, steps } = plan.legs[i];
        const { at, per, cut } = plan.t.legs[i];
        if (t < at) break;
        if (!cut && t < at + steps * per) return { ...r, walk: { from, dir, steps, k: (t - at) / per } };
      }
      if (t >= plan.t.land && plan.legs.some((l) => l.steps)) return { ...r, landed: plan.key };
      return r;
    };
    const read = (drew: boolean, ms = 0): FrameIn | null => {
      const cam = stage.cam;
      const p = pan.current;
      const svg = rig.current?.svg;
      if (!cam || !p || !svg || cam.el !== view.current) {
        show(false);
        return null;
      }
      const now = performance.now();
      if (ready && lastT && now - lastT < PAUSED_MS) {
        log.add(stage.ride ? "ride" : "else", now - lastT, drew, ms);
        if (!told && log.rides >= TELL.rides && log.frames >= TELL.frames) tell();
      }
      if (ready && lastT && !keep) {
        // (a gap of half a second or more is the browser holding the page's frames back, a window out of
        // sight or a screen going off, which it may do without calling the page hidden: not the drawing
        // being slow, so not counted; and too few frames counted is no verdict)
        const gap = now - lastT;
        if (gap < PAUSED_MS) {
          if (drew) {
            drawnMs += gap;
            drawnN++;
          } else {
            idleMs += gap;
            idleN++;
          }
        }
        if (!since) since = now;
        const over = now - since;
        if (probing) waited++;
        if (over > WATCH_MS && (!probing || idleN >= IDLE_FRAMES || waited > PROBE_WAIT)) {
          const avg = drawnN >= 8 ? drawnMs / drawnN : 0;
          if (idleN >= IDLE_FRAMES) {
            ambient = idleMs / idleN;
            ambientTill = now + AMBIENT_MS;
          }
          const idle = now < ambientTill ? ambient : 0;
          if (avg > HEAVY_MS && !idle && !probing) {
            // (heavy going, and no frame without the drawing to compare with, the scene busy all the
            // while: the layer holds a few back, and this looks again once they're in)
            api?.probe();
            probing = true;
            waited = 0;
          } else {
            // (heavy going and the drawing's doing, frames without it being quicker: it draws less, a
            // step at a time, remembered for the visit; still slow with nothing left to give up, the 2D
            // board. Frames as slow without the drawing are the browser's doing, a phone saving its
            // battery at 30 a second or a window out of sight: nothing to give up for that. With none
            // to compare with even after asking, it's taken for the drawing's)
            const ours = avg > HEAVY_MS && (!idle || avg > idle * 1.25 + 2);
            if ((window as unknown as { __w3dDebug?: boolean }).__w3dDebug)
              (window as unknown as { __w3dWatch: unknown }).__w3dWatch = { n: ++windows, drawn: Math.round(avg), idle: Math.round(idle), ours };
            const step = ours ? (api?.lighten() ?? null) : null;
            if (step !== null) {
              level = step;
              try {
                sessionStorage.setItem(QUALITY_KEY, String(step));
              } catch {
                // (private mode: this game only)
              }
            } else if (ours && avg > SLOW_MS) {
              try {
                sessionStorage.setItem(SLOW_KEY, "1");
              } catch {
                // (private mode: this game only)
              }
              stop();
              return null;
            }
            since = now;
            drawnN = drawnMs = idleN = idleMs = 0;
            probing = false;
          }
        }
      }
      lastT = document.hidden ? 0 : now;
      let m = 1;
      let ox = p.offsetLeft;
      let oy = p.offsetTop;
      const tf = p.style.transform;
      if (tf && tf !== "none") {
        const M = new DOMMatrixReadOnly(tf);
        m = M.a;
        ox += M.e;
        oy += M.f;
      }
      // (the seat dancing the lesson now, by the room's clock)
      const d = danceRef.current;
      const sNow = serverNow();
      const dancer =
        d && d.at !== null && sNow >= d.at && sNow < d.at + d.ms
          ? d.seat
          : null;
      // (what the teams' phones have just said, the newest of each)
      const said = new Map<number, { id: number; r: string }>();
      for (const x of reactionsNow()) {
        const seat = teamsRef.current.find((tm) => tm.id === x.team)?.seat;
        if (seat !== undefined && seat !== null) said.set(seat, x);
      }
      // (what the page lights on the board is over the picture, and would be over a card held up in it)
      box.classList.toggle("card-up", !!stage.draw);
      const tokens: TokenIn[] = [];
      for (const el of Array.from(
        svg.querySelectorAll<SVGGElement>("[data-seat]"),
      )) {
        const tok = el.querySelector<SVGGElement>(".token");
        const mood =
          /\br-(\w+)/.exec(
            el.querySelector(".react")?.getAttribute("class") ?? "",
          )?.[1] ?? "idle";
        // (a 2D token in the air: `translate(0 -hop)` after its turn upright, art/RoundBoard.tsx)
        const hop = -Number(
          /rotate\([^)]*\) translate\(0 (-?[\d.]+)\)/.exec(
            el.getAttribute("transform") ?? "",
          )?.[1] ?? 0,
        );
        tokens.push({
          seat: Number(el.dataset.seat),
          kind: Number(el.dataset.kind) || 0,
          x: Number(el.dataset.x) || 0,
          y: Number(el.dataset.y) || 0,
          k: Number(tok?.dataset.k) || 1,
          mood,
          said: said.get(Number(el.dataset.seat)) ?? null,
          now: !!tok?.classList.contains("now"),
          hop: Math.max(0, hop || 0),
          dance: dancer === Number(el.dataset.seat),
        });
      }
      // (who owns what, as the 2D board marks it: a pin stands at the rim of each place, to one side
      // of its landmark; a mortgaged place's lies flat)
      const owners: OwnerIn[] = [];
      for (const el of Array.from(svg.querySelectorAll<SVGGElement>(".sp[data-at]"))) {
        const color = el.querySelector(".om circle")?.getAttribute("fill");
        const at = Number(el.dataset.at);
        if (!color || !Number.isFinite(at)) continue;
        const [x, y] = xy(angleOf(at) - PIN.aside * (angleOf(1) - angleOf(0)), PIN.r);
        owners.push({ at, x, y, angle: Math.atan2(y, x), color, down: el.classList.contains("mort") });
      }
      // (the cities' houses and hotels, as the 2D board stands them now)
      const buildings: BuildingIn[] = [];
      for (const el of Array.from(
        svg.querySelectorAll<SVGGElement>(".bldg[data-at]"),
      )) {
        if (el.classList.contains("gone")) continue;
        const at = Number(el.dataset.at);
        const isHotel = el.classList.contains("hotel");
        const n = isHotel
          ? 5
          : el.querySelectorAll(":scope > .b-body > g").length;
        if (!n || !Number.isFinite(at)) continue;
        const a = angleOf(at);
        const [x, y] = xy(a, RBLD);
        const owner =
          svg
            .querySelector(`.sp[data-at="${at}"] .om circle`)
            ?.getAttribute("fill") ?? null;
        buildings.push({
          at,
          n,
          x,
          y,
          angle: (a * Math.PI) / 180,
          owner,
          rent: el.dataset.rent !== undefined,
        });
      }
      const on = ready && cam.c.tilt >= 0.05;
      show(on);
      const fl = flightRef.current;
      const ink = printed && stage.print;
      // A turn can move the SVG between calls to viewBoard. The wrapper holds
      // just the extra rotation (ride, opening shot or a two-finger twist).
      const extra = ink ? Number(/rotate\(([-.\d]+)deg\)/.exec(view.current!.style.transform)?.[1] ?? 0) : 0;
      return {
        cam: ink ? { ...cam.c, rot: ink.drawn + extra } : cam.c,
        print: ink ? {
          drawn: ink.drawn, near: ink.near, presses: ink.presses, lang: getLang(),
          active: Number(svg.querySelector<SVGGElement>(".sp.active")?.dataset.at ?? -1),
          aims: Array.from(svg.querySelectorAll<SVGPathElement>(".sp > .aim-glow"), (el) => {
            if (!aimStarts.has(el)) aimStarts.set(el, now);
            return {
              at: Number(el.parentElement!.dataset.at), main: el.classList.contains("main"),
              flash: parseFloat(el.style.getPropertyValue("--flash")), start: aimStarts.get(el)!,
            };
          }),
          middle: box.classList.contains("isles3d"),
        } : undefined,
        size: cam.size,
        lens: CAM.lens,
        ay: CAM.ay,
        m,
        ox,
        oy,
        w: size.w,
        h: size.h,
        tokens,
        ride: riding(sNow),
        walks: stage.walks,
        pays: stage.pays,
        angleOf,
        buildings,
        scale: scaleRef.current,
        isles: { flight: fl && fl.kind !== undefined ? { ...fl, kind: fl.kind } : null, fresh },
        day: stage.year ? dayDuring(roomDay(startedRef.current), sNow - stage.year.at, stage.year.show) : roomDay(startedRef.current),
        year: stage.year ? { key: stage.year.at, t: sNow - stage.year.at, cities: stage.year.cities, shells: stage.year.shells, show: stage.year.show } : null,
        // (a ride's own throw; or the latest throw no ride plays, which makes way for dice in the hand)
        // (and for a baggage claim: its belt goes round where they lie)
        dice: dressed(stage.dice ?? (stage.hand || stage.claim ? null : tossNow())),
        hand: dressed(stage.hand ?? heldForTest()),
        free: stage.free,
        cheer: cheerRef.current ?? cheerForTest(),
        draw: stage.draw ? { key: stage.draw.key, deck: stage.draw.deck, t: now - stage.draw.at, label: stage.draw.label, title: stage.draw.title, text: stage.draw.text, mine: stage.draw.mine, who: stage.draw.who, far: stage.draw.far, back: stage.draw.back } : drawForTest(),
        owners,
        stamp: stage.stamp ? { ...stage.stamp, t: now - stage.stamp.land } : null,
        orbit: stage.orbit,
        claim: claimIn(now),
        rain: rainIn(now),
        pot: potRef.current && { x: POT_AT[0], y: POT_AT[1], ...potRef.current },
      };
    };
    /** …as the dice of the team that throws it look. */
    function dressed<T extends { seat: number }>(x: T | null): (T & { look: DiceLook }) | null {
      return x && { ...x, look: DICE_LOOKS[teamsRef.current.find((t) => t.seat === x.seat)?.dice ?? "ivory"] };
    }
    const stop = () => {
      gone = true;
      api?.dispose();
      api = null;
      show(false);
      cv.style.display = "none";
      goneRef.current?.();
      onMiddleRef.current(false);
      stage.room = null;
      stage.diceAt = null;
      stage.cases = null;
    };
    const fresh = risesNow(startedRef.current);
    const start = () => loadWorld()
      .then((mod) => {
        if (gone) return;
        api = mod.mountWorld({
          canvas: cv,
          print,
          paper: print && rig.current ? {
            svg: rig.current.svg, lang: getLang(),
            chips: TEAM_COLORS.map((color, i) => ({ color, path: OWNER_PATH[TEAM_LETTERS[i]] })),
          } : undefined,
          assets: (name) => file(`3d/${name}`),
          read,
          light: lightDevice(),
          quality: (() => {
            try {
              return Number(sessionStorage.getItem(QUALITY_KEY)) || 0;
            } catch {
              return 0;
            }
          })(),
          // (each city's landmark between its name and its set's sign, out on its space)
          landmarks: BOARD.flatMap((sp, at) => {
            const city = CITY_AT[at];
            const a = angleOf(at);
            const [x, y] = xy(a, LANDMARK.r);
            if (city)
              return [
                {
                  id: city.id,
                  x,
                  y,
                  angle: (a * Math.PI) / 180,
                  scale: LANDMARK.scale,
                },
              ];
            // (a route's space: an airliner, nose along the ring the way the tokens go)
            if (sp.k === "route")
              return [
                {
                  id: "plane",
                  x,
                  y,
                  angle: (a * Math.PI) / 180,
                  scale: LANDMARK.scale,
                  along: true,
                },
              ];
            return [];
          }),
          colors: (() => {
            const css = getComputedStyle(
              rig.current?.svg ?? document.documentElement,
            );
            const c = (n: string, d: string) =>
              css.getPropertyValue(n).trim() || d;
            return {
              edge: c("--board-edge-hi", "#222a49"),
              edgeHi: c("--board-ink", "#c9c2ad"),
              coin: c("--coin", "#e9b949"),
              shade: c("--night-shade", "#03050c"),
              die: { face: c("--die-face", "#f4ead5"), edge: c("--die-edge", "#c9b994"), pip: c("--die-pip", "#1d2340"), red: c("--die-red", "#c8102e"), paper: c("--board-paper", "#1c2238"), ink: c("--board-ink", "#f1e6cf"), font: c("--display", "system-ui, sans-serif") },
              card: {
                paper: c("--print-paper", "#f1e6cf"),
                ink: c("--print-ink", "#1d2340"),
                accent: c("--accent", "#ff8a6b"),
                onAccent: c("--on-accent", "#0e0c22"),
                display: c("--display", "system-ui, sans-serif"),
                text: c("--font", "system-ui, sans-serif"),
                mono: c("--mono", "ui-monospace, monospace"),
              },
            };
          })(),
          // (the toy sea and its islands in the middle)
          isles: {
            url: file("3d/isles.toy"),
            cityAt: (at) => CITY_AT[at]?.id,
            teams: TEAM_COLORS,
            flyMs: FLY_MS,
            light: lightDevice(),
            onUp: (places) => {
              stage.plates = places;
              onMiddleRef.current(true);
            },
          },
          // (the room: a wooden table under the board, its window's sun and its lamp; what a move's
          // camera sees far off, the wall and the window's glow on it, is the page's to paint: a ride
          // asks the stage for them, ui/Ride.tsx)
          onDice: (key, x, y) => {
            stage.diceAt = { key, x, y };
          },
          claims,
          rains: drops ? dropLook(serverNow()) : null,
          onRain: () => (stage.rained = performance.now()),
          onCases: (at) => {
            stage.cases = at;
          },
          // (the big screen's is the same room: its dice's sum and its cards are sized for a room to read)
          big,
          room: {
            onLook: (now) => {
              stage.room = { wall: now.wall, glow: now.glow, walls: true };
            },
          },
          onReady: (done, why) => {
            printed = !!done;
            printWhy = why ?? "";
            ready = true;
          },
          onFail: (why) => {
            stop();
            if (print && why === "context lost") cv.addEventListener("webglcontextrestored", restore, { once: true });
          },
        });
      })
      .catch(() => stop());
    // A lost context takes the whole layer down. If it returns while mounted,
    // use a new renderer and new print, keeping the page's board until ready.
    const restore = () => {
      gone = ready = printed = false;
      lastT = 0;
      cv.style.display = "";
      start();
    };
    start();
    return () => {
      gone = true;
      cv.removeEventListener("webglcontextrestored", restore);
      document.removeEventListener("visibilitychange", leaving);
      sized.disconnect();
      unprint();
      api?.dispose();
      api = null;
      shownRef.current(false);
      stage.room = null;
      stage.diceAt = null;
    };
  }, []);
  return <canvas class="world3d" ref={canvas} aria-hidden="true" />;
}
