import type { RefObject } from "preact";
import { useLayoutEffect } from "preact/hooks";

/** What a phone's keyboard comes up for. */
const TYPED = "textarea, input:not([type=checkbox], [type=radio], [type=file], [type=date], [type=button], [type=submit])";
/** A keyboard is at least so high; what a browser's own bars take is less. */
const KEYS = 120;

/**
 * A sheet stands on the phone's keyboard, no taller than what is left of the screen (Sheet.css), so that what is typed and
 * what is pressed next are both in sight. An iPhone lays its keyboard over the page, and only pushes that up as far as the
 * field. How much it covers is asked of the browser only while somebody types: since iOS 26 it can go on saying so long
 * after the keyboard has gone (WebKit 297779), and a sheet would hang in the air.
 */
export function useKeys(dialog: RefObject<HTMLDialogElement>): void {
  useLayoutEffect(() => {
    const sheet = dialog.current!, view = window.visualViewport, { dataset, style } = sheet, off = new AbortController(), { signal } = off;
    if (!view) return;
    let soon = 0, held = false;
    const stand = (): void => {
      const on = document.activeElement, page = document.documentElement.clientHeight;
      // Away again only once it is sure, and no finger is down: a press takes the field's keyboard away as it begins, and
      // what it was meant for may not move from under it.
      if (!(on instanceof HTMLElement && sheet.contains(on) && on.matches(TYPED))) {
        clearTimeout(soon);
        if ("typing" in dataset || "keys" in dataset) soon = window.setTimeout(() => { if (held || document.activeElement?.matches(TYPED)) return stand(); delete dataset.typing; delete dataset.keys; }, 250);
        return;
      }
      clearTimeout(soon);
      // (what only explains goes as the keyboard comes, and not once it has: then the field would be seen to jump)
      if (matchMedia("(pointer: coarse)").matches) dataset.typing = "";
      if (Math.abs(view.scale - 1) > 0.01 || page - view.height < KEYS) return void delete dataset.keys;
      const was = "keys" in dataset;
      style.setProperty("--keys", `${Math.max(0, Math.round(page - view.height - view.offsetTop))}px`);
      style.setProperty("--seen", `${Math.round(view.height)}px`);
      dataset.keys = "";
      if (!was) on.scrollIntoView({ block: "nearest" });
    };
    for (const what of ["resize", "scroll"]) view.addEventListener(what, stand, { signal });
    for (const what of ["focusin", "focusout"]) sheet.addEventListener(what, stand, { signal });
    for (const what of ["pointerdown", "pointerup", "pointercancel"]) addEventListener(what, () => { held = what === "pointerdown"; }, { signal, capture: true });
    stand();
    return () => { clearTimeout(soon); off.abort(); };
  }, []);
}
