/**
 * A touch an iPhone can feel. An iPhone gives a web page no vibration, but a switch (iOS 18's
 * `<input type="checkbox" switch>`) ticks in the hand when a finger flips it, in Safari and in the
 * browsers inside WeChat and the rest. Only a finger's own flip counts: since 26.5 a script's is
 * silent. So a switch nobody sees is laid under the finger:
 *
 * - `<Tick />` inside a button: one tick for a tap.
 * - `feelOn(el)` (lib/feel.ts): a surface to drag on, with ticks wherever the game says, or to drum on.
 *
 * How the switch behaves is read from WebKit's own source (CheckboxInputType.cpp); moving it about
 * under a finger is how ios-haptics and vibration (both MIT) do it. Phones that can vibrate go on
 * doing it through haptic(); on anything but an iPhone nothing here puts anything on the page.
 */
let can: boolean | undefined;
/** An iPhone (an iPad has nothing to tick with) whose Safari knows switches. */
export const canTick = () => (can ??= typeof HTMLInputElement !== "undefined" && "switch" in HTMLInputElement.prototype && /iPhone|iPod/.test(navigator.userAgent));

/** (React has no word for a switch: the attribute is put on by hand) */
export const asSwitch = (el: HTMLInputElement | null) => el?.setAttribute("switch", "");

/** (the button has to be positioned: one that isn't is made so, on an iPhone only) */
const lieOver = (el: HTMLElement | null) => {
  const button = el?.parentElement;
  if (button && getComputedStyle(button).position === "static") button.style.position = "relative";
};

/**
 * Inside a button: a finger's tap lands on the label, the
 * label flips the switch, the phone ticks, and the tap goes on to the button as it always did. (The
 * switch's own click stops at the switch: the button hears one tap, not two.) A key, or a screen
 * reader, presses the button itself: nothing changes for them.
 */
export function Tick() {
  if (!canTick()) return null;
  return (
    <label ref={lieOver} aria-hidden="true" style={{ position: "absolute", inset: 0, borderRadius: "inherit", cursor: "inherit" }}>
      <input type="checkbox" tabIndex={-1} ref={asSwitch} onClick={(e) => e.stopPropagation()} style={{ display: "none" }} />
    </label>
  );
}

/** What a tap does that takes its own button off the page: on an iPhone, once the tap is over (its switch ticks after the page has heard the tap, and has to be there still). */
export const afterTap = (does: () => void) => (canTick() ? void window.setTimeout(does) : does());
