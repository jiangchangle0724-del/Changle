/* What lib/tick.tsx and lib/feel.ts both stand on (tick.tsx says how it works). */
let can: boolean | undefined;
/** An iPhone (an iPad has nothing to tick with) whose Safari knows switches. */
export const canTick = () => (can ??= typeof HTMLInputElement !== "undefined" && "switch" in HTMLInputElement.prototype && /iPhone|iPod/.test(navigator.userAgent));

/** (React has no word for a switch: the attribute is put on by hand) */
export const asSwitch = (el: HTMLInputElement | null) => el?.setAttribute("switch", "");
