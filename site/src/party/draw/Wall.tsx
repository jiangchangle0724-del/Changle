import { useLayoutEffect, type RefObject } from "react";
import { Neon } from "./neon/neon";

/**
 * Whether this phone lights the wall: WebGL 2 with a graphics chip behind it. Without one the board is
 * drawn flat (components/DrawingPlate.tsx), which any browser can. (The checks' browsers draw in software only; they get
 * the wall anyway, a picture at a time.)
 */
function glows(): boolean {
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
 * The brick wall behind the whole screen, with the board `at` (a square on the page) as the part you
 * draw on. `onNeon` gets the light board to draw with, or null where the board is drawn flat.
 */
export function Wall({ at, onNeon }: { at: RefObject<HTMLElement | null>; onNeon: (n: Neon | null) => void }) {
  useLayoutEffect(() => {
    if (!glows()) {
      onNeon(null);
      return;
    }
    // (a canvas of its own each time: once a canvas has given its graphics back it can't have them again)
    const canvas = document.createElement("canvas");
    canvas.className = "dg-wall";
    canvas.setAttribute("aria-hidden", "true");
    document.body.append(canvas);
    let neon: Neon;
    try {
      neon = new Neon(canvas);
    } catch {
      canvas.remove();
      onNeon(null);
      return;
    }
    const fit = () => {
      const c = canvas.getBoundingClientRect();
      if (c.width < 2 || c.height < 2) return;
      neon.resize(c.width, c.height);
      const b = at.current?.getBoundingClientRect();
      if (b && b.width > 2) neon.place({ x: b.left - c.left, y: b.top - c.top, size: b.width });
    };
    fit();
    // (the screen slides in when it opens, and the page can scroll on a small phone: the board is where it is)
    neon.before = fit;
    const ro = new ResizeObserver(fit);
    ro.observe(canvas);
    if (at.current) ro.observe(at.current);
    window.addEventListener("scroll", fit, { passive: true, capture: true });
    window.addEventListener("resize", fit);
    neon.wake(1200);
    onNeon(neon);
    // (the local checks look at what is on the wall)
    if (import.meta.env.DEV) (window as unknown as { __neon?: Neon }).__neon = neon;
    // the phone took the graphics away (it was asleep, or short of memory) and doesn't give them back:
    // the drawing goes on, flat
    let lost = 0;
    const onLost = () => {
      window.clearTimeout(lost);
      lost = window.setTimeout(() => {
        canvas.style.display = "none";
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
      ro.disconnect();
      window.removeEventListener("scroll", fit, { capture: true });
      window.removeEventListener("resize", fit);
      onNeon(null);
      neon.destroy();
      canvas.remove();
    };
    // the wall is put up once, with the screen
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}
