/**
 * A touch an iPhone can feel. An iPhone gives a web page no vibration, but a switch (iOS 18's
 * `<input type="checkbox" switch>`) ticks in the hand when a finger flips it, in Safari and in the
 * browsers inside WeChat and the rest. Only a finger's own flip counts: since 26.5 a script's is
 * silent. So a switch nobody sees is laid under the finger:
 *
 * - `<Tick />` inside a button: one tick for a tap.
 * - `feelOn(el)`: a surface to drag on, with ticks wherever the game says, or to drum on.
 *
 * How the switch behaves is read from WebKit's own source (CheckboxInputType.cpp); moving it about
 * under a finger is how ios-haptics and vibration (both MIT) do it. Phones that can vibrate go on
 * doing it through haptic(); on anything but an iPhone nothing here puts anything on the page.
 */
let can: boolean | undefined;
/** An iPhone (an iPad has nothing to tick with) whose Safari knows switches. */
const canTick = () => (can ??= typeof HTMLInputElement !== "undefined" && "switch" in HTMLInputElement.prototype && /iPhone|iPod/.test(navigator.userAgent));

/** (React has no word for a switch: the attribute is put on by hand) */
const asSwitch = (el: HTMLInputElement | null) => el?.setAttribute("switch", "");

/**
 * Inside a button (which has to be `position: relative`): a finger's tap lands on the label, the
 * label flips the switch, the phone ticks, and the tap goes on to the button as it always did. (The
 * switch's own click stops at the switch: the button hears one tap, not two.) A key, or a screen
 * reader, presses the button itself: nothing changes for them.
 */
export function Tick() {
  if (!canTick()) return null;
  return (
    <label aria-hidden="true" style={{ position: "absolute", inset: 0, borderRadius: "inherit", cursor: "inherit" }}>
      <input type="checkbox" tabIndex={-1} ref={asSwitch} onClick={(e) => e.stopPropagation()} style={{ display: "none" }} />
    </label>
  );
}

/** What a tap does that takes its own button off the page: on an iPhone, once the tap is over (its switch ticks after the page has heard the tap, and has to be there still). */
export const afterTap = (does: () => void) => (canTick() ? void window.setTimeout(does) : does());

export type Feel = {
  /** what the surface is to a finger from its next touch on: something to drag on, to drum on (a tick a tap, each finger its own), or neither */
  mode: (what: "drag" | "drum" | null) => void;
  /** so many ticks, as the finger that's dragging moves on (none, if no finger is) */
  tick: (times?: number) => void;
  /** taken off the page */
  stop: () => void;
};

/** Safari follows a finger on a switch only once it has been there 200 milliseconds (moved before that, it wouldn't tick for the rest of the drag) */
const WAKES = 240;
/** ticks nearer to each other than this blur into one */
const APART = 62;
/** a tick that has waited this long for the finger to move isn't about anything any more */
const STALE = 160;

/**
 * Laid over `host` (positioned, its own children under it): the touches go through these switches, and
 * its pointer events come up from them as they did before. While a finger drags, Safari ticks each time
 * it finds the finger on the switch's other half. So the switch is four times as wide as the surface,
 * and a tick is the whole of it moved across, putting its other half under a finger that never left.
 */
export function feelOn(host: HTMLElement): Feel | null {
  if (!canTick()) return null;
  const cover = document.createElement("div");
  cover.setAttribute("aria-hidden", "true");
  cover.dataset.feel = "";
  Object.assign(cover.style, { position: "absolute", inset: "0", contain: "strict", opacity: "0.01", pointerEvents: "none" });
  const make = (at: Partial<CSSStyleDeclaration>) => {
    const s = document.createElement("input");
    s.type = "checkbox";
    asSwitch(s);
    s.tabIndex = -1;
    // (drawn as nothing at all: there's no thumb to slide, and nothing to paint while it's moved about)
    Object.assign(s.style, { position: "absolute", margin: "0", padding: "0", border: "0", background: "none", appearance: "none", direction: "ltr", touchAction: "none", ...at });
    s.addEventListener("click", (e) => e.stopPropagation());
    cover.append(s);
    return s;
  };
  const long = make({ top: "0", width: "400%", height: "100%" });
  const pads = Array.from({ length: 6 }, (_, i) => make({ left: `${(i % 3) * 33.34}%`, top: i < 3 ? "0" : "50%", width: "33.34%", height: "50%" }));

  /** the half the finger is on */
  let right = false;
  const lay = () => {
    long.style.left = right ? "-286%" : "-14%";
  };
  /** when the finger came down, when it last ticked, how many ticks are to come and since when */
  let down = 0;
  let last = 0;
  let owed = 0;
  let since = 0;

  long.addEventListener(
    "touchstart",
    (e) => {
      if (e.targetTouches.length !== 1) return;
      right = long.checked;
      lay();
      down = performance.now();
      last = owed = 0;
    },
    { passive: true },
  );
  // Safari looks where the finger is right after this: moved now, it ticks now
  long.addEventListener(
    "touchmove",
    () => {
      const now = performance.now();
      if (!owed || !down || now < down + WAKES || now < last + APART) return;
      if (now > Math.max(since, down + WAKES, last + APART) + STALE) {
        owed = 0;
        return;
      }
      owed--;
      last = now;
      right = !right;
      lay();
      // (its new place has to be worked out before Safari looks)
      long.getBoundingClientRect();
    },
    { passive: true },
  );
  const lifted = (e: TouchEvent) => {
    if (e.targetTouches.length) return;
    down = owed = 0;
  };
  long.addEventListener("touchend", lifted, { passive: true });
  long.addEventListener("touchcancel", lifted, { passive: true });
  lay();
  const mode: Feel["mode"] = (what) => {
    long.style.pointerEvents = what === "drag" ? "auto" : "none";
    for (const p of pads) p.style.pointerEvents = what === "drum" ? "auto" : "none";
  };
  mode(null);
  host.append(cover);
  return {
    mode,
    tick(times = 1) {
      if (!down) return;
      since = performance.now();
      owed = Math.max(owed, times);
    },
    stop: () => cover.remove(),
  };
}
