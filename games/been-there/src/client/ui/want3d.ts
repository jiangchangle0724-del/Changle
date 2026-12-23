// Whether this screen stands the 3D travelers on the board (ui/World3D.tsx draws them): the setting,
// WebGL, motion, a light phone, and whether the board was found too slow this visit. On its own so the
// team faces (ui/common.tsx, the travelers' portraits) can ask without loading the 3D layer's code.
import { lightDevice } from "../art/satellite";
import { reducedMotion } from "../motion";
import { prefs } from "../prefs";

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

/** The visit's note that the 3D board was too slow here (sessionStorage). */
export const SLOW_KEY = "bt.w3d.slow";
/** (A test's own switch: never give way for frame times, a software-drawn page being slow anyway.) */
export const keepAnyway = () => {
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

/** Whether this screen stands the 3D travelers on the board: the setting (on unless turned off, and off
 * on a light phone unless turned on), WebGL, motion not reduced, and not found too slow this visit.
 * (Under a test robot it's off unless a test turns it on: `bt.w3d` = "1".) */
export function world3dWanted(): boolean {
  const pick = prefs.world3d;
  if (pick === false || reducedMotion()) return false;
  if (
    pick === null &&
    (lightDevice() || (typeof navigator !== "undefined" && navigator.webdriver))
  )
    return false;
  // (asked last: finding out makes a drawing surface, and the faces ask on every screen)
  return webgl() && !slowHere();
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
