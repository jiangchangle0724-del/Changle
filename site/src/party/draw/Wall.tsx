import { useLayoutEffect, useRef, type RefObject } from "react";
import { oops } from "../../lib/oops";
import { holdStreet, makeAhead } from "./neon/ahead";
import { Neon } from "./neon/neon";

/**
 * Whether this phone lights the wall: WebGL 2 with a graphics chip behind it. Without one the board is
 * drawn flat (components/DrawingPlate.tsx), which any browser can. (The checks' browsers draw in software only; they get
 * the wall anyway, a picture at a time.)
 */
let known: boolean | null = null;
export function glows(): boolean {
  known ??= look();
  return known;
}
function look(): boolean {
  try {
    if (navigator.webdriver) return true;
    const gl = document.createElement("canvas").getContext("webgl2", { failIfMajorPerformanceCaveat: true });
    if (!gl) return false;
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    const name = String(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return !/swiftshader|llvmpipe|softpipe|lavapipe|software|basic render/i.test(name);
  } catch {
    return false;
  }
}

/**
 * What fills the whole screen of a phone ends where the phone's own bars begin, and those are the page's
 * night color: laid over the picture, two soft shadows take it there (styles/draw-wall.css), so no edge
 * runs across under the clock. Returns: not any more.
 */
export function edges(): () => void {
  const e = document.createElement("i");
  e.className = "dg-edges";
  e.setAttribute("aria-hidden", "true");
  document.body.append(e);
  return () => e.remove();
}

/** the bricks on the big screen's stage, against a phone's */
const STAGE_BRICKS = 1.7;

/** where an element stands on its page, before anything is scaled or turned */
function spot(el: HTMLElement): [number, number] {
  let x = 0;
  let y = 0;
  for (let e: HTMLElement | null = el; e; e = e.offsetParent as HTMLElement | null) {
    x += e.offsetLeft;
    y += e.offsetTop;
  }
  return [x, y];
}

/**
 * The brick wall behind the whole screen, with the board `at` (a square on the page) as the part you
 * draw on. `onNeon` gets the light board to draw with, or null where the board is drawn flat.
 * `inside`: the wall fills that element instead (the big screen's stage), its bricks as big as a wall
 * across the room needs them (`bricks`: as big as these, for a phone's own screen laid over another: 真心话大冒险
 * borrows the wall for a dare, games/guest/DrawBit.tsx). `quiet`: nobody is about to draw, so the street the lap ends in may be made
 * meanwhile (neon/ahead.ts).
 */
export function Wall({ at, onNeon, inside, bricks = STAGE_BRICKS, quiet }: { at: RefObject<HTMLElement | null>; onNeon: (n: Neon | null) => void; inside?: RefObject<HTMLElement | null>; bricks?: number; quiet: boolean }) {
  const calm = useRef(quiet);
  calm.current = quiet;
  useLayoutEffect(() => {
    if (!glows()) {
      onNeon(null);
      return;
    }
    // (a canvas of its own each time: once a canvas has given its graphics back it can't have them again)
    const canvas = document.createElement("canvas");
    canvas.className = inside ? "dg-wall is-inside" : "dg-wall";
    canvas.setAttribute("aria-hidden", "true");
    (inside?.current ?? document.body).append(canvas);
    let neon: Neon;
    try {
      neon = new Neon(canvas);
    } catch (e) {
      oops("error", e);
      canvas.remove();
      onNeon(null);
      return;
    }
    const noEdges = inside ? () => {} : edges();
    let watched: HTMLElement | null = null;
    const fit = () => {
      const c = canvas.getBoundingClientRect();
      if (c.width < 2 || c.height < 2) return;
      // (the big screen's stage is laid out at one size and shown at another, on its side on a phone that
      // only watches: `k` screen pixels to one of its own)
      const k = inside ? Math.sqrt((c.width * c.height) / (canvas.offsetWidth * canvas.offsetHeight)) : 1;
      if (inside) neon.resize(canvas.offsetWidth * k, canvas.offsetHeight * k, undefined, bricks * k);
      else neon.resize(c.width, c.height);
      // (the board goes and comes back with the lap's end: watch the one that is there)
      if (at.current !== watched) {
        if (watched) ro.unobserve(watched);
        watched = at.current;
        if (watched) ro.observe(watched);
      }
      if (!watched?.offsetWidth) return;
      if (inside) {
        const [bx, by] = spot(watched);
        const [cx, cy] = spot(canvas);
        neon.place({ x: (bx - cx) * k, y: (by - cy) * k, size: watched.offsetWidth * k });
      } else {
        const b = watched.getBoundingClientRect();
        neon.place({ x: b.left - c.left, y: b.top - c.top, size: b.width });
      }
    };
    const refit = () => {
      fit();
      neon.settle();
    };
    const ro = new ResizeObserver(refit);
    fit();
    // (the screen slides in when it opens, and the page can scroll on a small phone: the board is where it is)
    neon.before = fit;
    ro.observe(canvas);
    window.addEventListener("scroll", fit, { passive: true, capture: true });
    window.addEventListener("resize", refit);
    neon.wake(1200);
    onNeon(neon);
    // a step of the street's making whenever nothing moves here either and no finger is down: a step can take a
    // phone a moment, and nobody should feel it. (Not in the checks' browsers: without a graphics chip, five of
    // them on one machine have enough to do)
    const letGo = holdStreet();
    let touched = 0;
    const touch = () => (touched = performance.now());
    window.addEventListener("pointerdown", touch, { passive: true, capture: true });
    const ahead = navigator.webdriver ? 0 : window.setInterval(() => {
      if (!calm.current || document.visibilityState !== "visible" || performance.now() - touched < 600 || !neon.resting(250)) return;
      if (!makeAhead()) window.clearInterval(ahead);
    }, 90);
    // (the local checks look at what is on the wall)
    if (import.meta.env.DEV) (window as unknown as { __neon?: Neon }).__neon = neon;
    // the phone took the graphics away (it was asleep, or short of memory) and doesn't give them back:
    // the drawing goes on, flat
    let lost = 0;
    const onLost = () => {
      window.clearTimeout(lost);
      lost = window.setTimeout(() => {
        canvas.style.display = "none";
        noEdges();
        onNeon(null);
      }, 1500);
    };
    const onBack = () => window.clearTimeout(lost);
    canvas.addEventListener("webglcontextlost", onLost);
    canvas.addEventListener("webglcontextrestored", onBack);
    return () => {
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onBack);
      window.clearTimeout(lost);
      window.clearInterval(ahead);
      window.removeEventListener("pointerdown", touch, { capture: true });
      ro.disconnect();
      window.removeEventListener("scroll", fit, { capture: true });
      window.removeEventListener("resize", refit);
      letGo();
      onNeon(null);
      neon.destroy();
      canvas.remove();
      noEdges();
    };
    // the wall is put up once, with the screen
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}
