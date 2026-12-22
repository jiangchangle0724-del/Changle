/** (React has no word for a switch: the attribute is put on by hand) */
const asSwitch = (el: HTMLInputElement | null) => el?.setAttribute("switch", "");

/**
 * A touch an iPhone can feel. It gives a web page no vibration, but its Safari (and WeChat's browser,
 * which is Safari) ticks when a finger flips a switch: so an invisible label lies over the button with a
 * switch in it that nobody sees. The tap lands on the label, the label flips the switch, the phone ticks,
 * and the tap goes on to the button as it always did. The same as 两清's (split/parts.tsx).
 */
export function Tick() {
  return (
    <label className="eu-tick" aria-hidden="true">
      <input type="checkbox" tabIndex={-1} ref={asSwitch} onClick={(e) => e.stopPropagation()} />
    </label>
  );
}

/** What the tap does, right after it: the switch flips last of all, and it can't once its button has gone. */
export const afterTick = (what: () => void) => void window.setTimeout(what, 0);
