/**
 * Whether this phone draws the club in 3D (after limbo's scene3d/gl.ts and the booth's robot3d.ts):
 * only with a graphics chip. Drawn in software, three.js would take the processor from the music and
 * the motion sensor: the drawn club stays, and three.js isn't even downloaded. The checks' browsers
 * draw in software only and see the drawn club; freeze_club_check.py asks for the 3D (`__fzGl`).
 */
const forced = () => import.meta.env.DEV && typeof window !== "undefined" && (window as unknown as { __fzGl?: boolean }).__fzGl === true;

export function wants3d(): boolean {
  if (typeof window === "undefined") return false;
  if (forced()) return true;
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    if (!gl) return false;
    let name = String(gl.getParameter(gl.RENDERER) ?? "");
    if (/^webkit webgl$/i.test(name)) {
      const info = gl.getExtension("WEBGL_debug_renderer_info");
      if (info) name = String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL) ?? name);
    }
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    const strict = document.createElement("canvas").getContext("webgl2", { failIfMajorPerformanceCaveat: true });
    strict?.getExtension("WEBGL_lose_context")?.loseContext();
    return !!strict && !/swiftshader|llvmpipe|softpipe|lavapipe|software|basic render/i.test(name);
  } catch {
    return false;
  }
}

/** The first frames are timed (not in the checks' browsers, slow on purpose, unless they ask). */
export const watchFrames = () => !forced() || (window as unknown as { __fzWatch?: boolean }).__fzWatch === true;

/** How sharp to draw in `el`: the screen's own pixels it covers (a TV's stage is scaled to fit), at most 2. */
export function ratio(el: HTMLElement): number {
  // (the checks draw in software: they ask for fewer pixels)
  const asked = forced() ? (window as unknown as { __fzRatio?: number }).__fzRatio : undefined;
  if (asked) return asked;
  const shown = el.getBoundingClientRect().width;
  const laid = el.clientWidth || shown || 1;
  return Math.max(0.75, Math.min(2, (window.devicePixelRatio || 1) * (shown > 0 ? shown / laid : 1)));
}

/** The floor on the page stands still while this is on (a film of it is being made). */
export const resting = { on: false };
