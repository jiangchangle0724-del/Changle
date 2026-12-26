/**
 * 国王游戏 · can this phone draw the court in 3D? A graphics chip, yes; drawn by the processor (an old
 * laptop, a browser under test), no: the drawn court then (Flat.tsx). Asked once a page.
 */
type Is = "chip" | "software" | "none";
let known: Is | null = null;

export function glIs(): Is {
  if (known) return known;
  try {
    const c = document.createElement("canvas");
    const gl = c.getContext("webgl2");
    if (!gl) return (known = "none");
    let name = String(gl.getParameter(gl.RENDERER) ?? "");
    if (/^webkit webgl$/i.test(name)) {
      const info = gl.getExtension("WEBGL_debug_renderer_info");
      if (info) name = String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL) ?? name);
    }
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    const strict = document.createElement("canvas").getContext("webgl2", { failIfMajorPerformanceCaveat: true });
    strict?.getExtension("WEBGL_lose_context")?.loseContext();
    return (known = !strict || /swiftshader|llvmpipe|softpipe|lavapipe|software|basic render/i.test(name) ? "software" : "chip");
  } catch {
    return (known = "none");
  }
}

/** A check may ask for the 3D court whatever draws it (dev only). */
const anyGl = () => import.meta.env.DEV && (window as unknown as { __kingAnyGl?: boolean }).__kingAnyGl === true;

export const canDraw3D = () => {
  const is = glIs();
  return is === "chip" || (is === "software" && anyGl());
};
/** it was tried here and it was too slow (or broke): not again this visit */
let gaveUp = false;
export const giveUp3D = () => {
  gaveUp = true;
};
/** a big screen that couldn't keep up when it was tried out: once may have been a bad moment, twice is the screen */
let struggled = 0;
export const struggled3D = () => {
  if (++struggled > 1) giveUp3D();
};
export const want3D = () => !gaveUp && canDraw3D();
/** How sharp a check wants it drawn (dev only: a processor drawing it needs all the help it can get). */
export const testSharp = () => (import.meta.env.DEV ? (window as unknown as { __kingSharp?: number }).__kingSharp : undefined);
