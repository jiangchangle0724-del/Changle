import { upOf } from "../sensors";

/**
 * The stage as a window: tip the phone in your hand to one side and you see round the people a little.
 * It counts from how the phone has been held for the last second or two, so however somebody likes to
 * hold it, the picture is straight. An iPhone only says how it's tipped once motion sensing is allowed
 * (the first game asks), a computer or a television never does, and then the picture just stays put.
 */

/** As far as it goes to either side (degrees of the phone), and how soon a new way of holding it is the usual one. */
const MOST = 18;
const USUAL_S = 1.8;

/** `tell` hears how far the phone is tipped, in degrees, its right side up is more. Stops when called. */
export function watchTip(tell: (deg: number) => void) {
  let usual: number | null = null;
  let at = 0;
  const read = (e: DeviceOrientationEvent) => {
    if (typeof e.beta !== "number" || typeof e.gamma !== "number" || document.documentElement.dataset.turned !== undefined) return;
    const tip = (Math.asin(Math.max(-1, Math.min(1, upOf(e.beta, e.gamma)[0]))) * 180) / Math.PI;
    const t = performance.now();
    usual ??= tip;
    usual += (tip - usual) * (1 - Math.exp(-Math.min(0.2, (t - at) / 1000) / USUAL_S));
    at = t;
    tell(Math.max(-MOST, Math.min(MOST, tip - usual)));
  };
  window.addEventListener("deviceorientation", read);
  return () => {
    window.removeEventListener("deviceorientation", read);
    tell(0);
  };
}
