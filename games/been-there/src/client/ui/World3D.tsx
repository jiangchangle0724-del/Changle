// The board's 3D layer: real travelers standing on the board in real light (world3d/main.ts, built on
// its own as world3d.js and loaded only here). It draws over the board, under everything else, with the
// board's own camera; the board's 2D tokens hide while it shows (`.w3d` on the board's frame), and come
// back whenever it can't: no WebGL, motion reduced, the setting off, a flat board, a slow phone, or a
// file that didn't load. The 2D tokens stay in the page either way: they're where the 3D layer reads
// where everyone stands and how they feel.
import { useEffect, useRef } from "preact/hooks";
import type { RefObject } from "preact";
import type {
  BuildingIn,
  FrameIn,
  TokenIn,
  WorldApi,
  mountWorld,
} from "../world3d/main";
import { RBLD, angleOf, xy, type Rig } from "../art/RoundBoard";
import { BOARD, CITIES, CITY_AT } from "../../engine";
import { DUSK, MAP_FILES, lightDevice, mapUrl, sunNow } from "../art/satellite";
import { COORDS } from "../art/geo";
import { FLY_MS, GROUP_DOT, type Flight } from "../art/RouteMap";
import { BASE } from "../base";
import { reducedMotion } from "../motion";
import { prefs } from "../prefs";
import { CAM } from "./Ride";
import { stage } from "./stage3d";
import { serverNow } from "../store";
import type { DanceView } from "../../room/protocol";

type WorldModule = { mountWorld: typeof mountWorld };
let loading: Promise<WorldModule> | null = null;
function loadWorld(): Promise<WorldModule> {
  loading ??= new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = `${BASE}/world3d.js`;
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

let gl: boolean | null = null;
function webgl() {
  if (gl !== null) return gl;
  try {
    const c = document.createElement("canvas");
    gl = !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    gl = false;
  }
  return gl;
}

const SLOW_KEY = "bt.w3d.slow";
/** (A test's own switch: never give way for frame times, a software-drawn page being slow anyway.) */
const keepAnyway = () => {
  try {
    return localStorage.getItem("bt.w3d.keep") === "1";
  } catch {
    return false;
  }
};
const slowHere = () => {
  try {
    return sessionStorage.getItem(SLOW_KEY) === "1";
  } catch {
    return false;
  }
};

/** Whether this screen stands real travelers on the board: the setting (on unless turned off, and off
 * on a light phone unless turned on), WebGL, motion not reduced, and not found too slow this visit.
 * (Under a test robot it's off unless a test turns it on: `bt.w3d` = "1".) */
export function world3dWanted(): boolean {
  const pick = prefs.world3d;
  if (pick === false || reducedMotion() || !webgl()) return false;
  if (
    pick === null &&
    (lightDevice() || (typeof navigator !== "undefined" && navigator.webdriver))
  )
    return false;
  return !slowHere();
}

/** Whether this screen can draw the 3D board at all (the setting is only offered where it can). */
export const canDraw3d = () => webgl();

/** The setting, picked (turned on, a slow phone gets another go). */
export function setWorld3d(on: boolean) {
  prefs.world3d = on;
  if (on)
    try {
      sessionStorage.removeItem(SLOW_KEY);
    } catch {
      // (nothing kept)
    }
}

/** How far out on its space a city's landmark stands (board units), and how big it's drawn: past the end
 * of its name (which reaches about 446 out, read across a space at the side of the board) and just in
 * from its set's sign (475), small enough to stand clear of both. */
const LANDMARK = { r: 462, scale: 0.72 };

/** Frame times past this (ms, on average over a few seconds) and the 3D layer gives way to the 2D board. */
const SLOW_MS = 48;
/** A frame this long after the last is the browser pausing the page, not counted (ms). */
const PAUSED_MS = 500;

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
  globe,
  onShown,
  onGlobe,
}: {
  wrap: RefObject<HTMLDivElement>;
  pan: RefObject<HTMLDivElement>;
  view: RefObject<HTMLDivElement>;
  rig: RefObject<Rig | null>;
  scale: number;
  /** Rio's dance in play, if any (the room's: its seat, when the lesson starts and how long it is). */
  dance: DanceView | null;
  /** The globe in the middle (a phone's; not the big screen, which has its own): the team on turn's
   * city and the latest flight. Null: no globe. */
  globe: { focus: string | null; flight: Flight | null } | null;
  onShown: (on: boolean) => void;
  /** The globe has come up: the flat map steps aside. */
  onGlobe: (on: boolean) => void;
}) {
  const globeRef = useRef(globe);
  globeRef.current = globe;
  const onGlobeRef = useRef(onGlobe);
  onGlobeRef.current = onGlobe;
  const danceRef = useRef(dance);
  danceRef.current = dance;
  const canvas = useRef<HTMLCanvasElement>(null);
  const scaleRef = useRef(scale);
  scaleRef.current = scale;
  const shownRef = useRef(onShown);
  shownRef.current = onShown;
  useEffect(() => {
    const cv = canvas.current;
    const box = wrap.current;
    if (!cv || !box) return;
    let api: WorldApi | null = null;
    let gone = false;
    let ready = false;
    let shown = false;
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
      shownRef.current(on);
    };
    // (a slow phone: frame times watched once the travelers are up)
    let since = 0;
    let frames = 0;
    let lastT = 0;
    let spent = 0;
    const read = (): FrameIn | null => {
      const cam = stage.cam;
      const p = pan.current;
      const svg = rig.current?.svg;
      if (!cam || !p || !svg || cam.el !== view.current) {
        show(false);
        return null;
      }
      const now = performance.now();
      if (ready && lastT && !keep) {
        // (a gap of half a second or more is the browser holding the page's frames back, a window out of
        // sight or a screen going off, which it may do without calling the page hidden: not the drawing
        // being slow, so not counted; and too few frames counted is no verdict)
        const gap = now - lastT;
        if (gap < PAUSED_MS) {
          spent += gap;
          frames++;
        }
        if (!since) since = now;
        if (now - since > 4000) {
          if (frames >= 8 && spent / frames > SLOW_MS) {
            try {
              sessionStorage.setItem(SLOW_KEY, "1");
            } catch {
              // (private mode: this game only)
            }
            stop();
            return null;
          }
          since = now;
          spent = 0;
          frames = 0;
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
          now: !!tok?.classList.contains("now"),
          hop: Math.max(0, hop || 0),
          dance: dancer === Number(el.dataset.seat),
        });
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
      const gl = globeRef.current;
      const r = rig.current;
      return {
        cam: cam.c,
        size: cam.size,
        lens: CAM.lens,
        ay: CAM.ay,
        m,
        ox,
        oy,
        w: size.w,
        h: size.h,
        tokens,
        ride: stage.ride,
        buildings,
        scale: scaleRef.current,
        mask: p.dataset.mask ?? "",
        globe:
          gl && r
            ? {
                focus: gl.focus,
                flight: gl.flight && gl.flight.kind !== undefined ? { ...gl.flight, kind: gl.flight.kind } : null,
                rest: r.focusRotation(),
                lean: r.lean,
              }
            : null,
      };
    };
    const stop = () => {
      gone = true;
      api?.dispose();
      api = null;
      show(false);
      cv.style.display = "none";
      onGlobeRef.current(false);
    };
    loadWorld()
      .then((mod) => {
        if (gone) return;
        api = mod.mountWorld({
          canvas: cv,
          assets: `${BASE}/3d/`,
          read,
          light: lightDevice(),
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
              shade: c("--night-shade", "#03050c"),
            };
          })(),
          // (the real world as a globe in the middle: the big screen's pictures, the cities in their
          // regions' colours with the board's ink round them)
          globe: globeRef.current
            ? {
                day: mapUrl(MAP_FILES.globe[2048][0]),
                night: mapUrl(MAP_FILES.globe[2048][1]),
                cities: Object.fromEntries(CITIES.filter((c) => COORDS[c.id]).map((c) => [c.id, COORDS[c.id]])),
                dots: Object.fromEntries(CITIES.map((c) => [c.id, GROUP_DOT[c.group]])),
                paper: cssVar("--board-ink", "#f1e6cf"),
                ring: cssVar("--globe-ring", "#c4a061"),
                sunAt: sunNow,
                dusk: DUSK,
                flyMs: FLY_MS,
                light: lightDevice(),
                onUp: () => onGlobeRef.current(true),
              }
            : undefined,
          onReady: () => {
            ready = true;
          },
          onFail: () => stop(),
        });
      })
      .catch(() => stop());
    return () => {
      gone = true;
      sized.disconnect();
      api?.dispose();
      api = null;
      shownRef.current(false);
    };
  }, []);
  return <canvas class="world3d" ref={canvas} aria-hidden="true" />;
}
