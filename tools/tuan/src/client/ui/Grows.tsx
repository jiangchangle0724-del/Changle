// In a sheet that comes before what's in it (what the shop has is asked for, a picture is drawn): it's put among the sheet's
// own, and once that's there the sheet rises to its new height (T234). It stands at the foot of the screen, so it used to
// be taller at once, and its title and its way out jumped up under the finger.
import { useLayoutEffect, useRef } from "preact/hooks";
import { ms, token } from "./common";

/** So much taller is a word more, and no matter. */
const LITTLE = 24;
/** Nothing rises where the phone is asked to keep still. */
const STILL = "(prefers-reduced-motion: reduce)";

export function Grows() {
  const mark = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const sheet = mark.current?.closest<HTMLElement>(".sheet");
    if (!sheet || typeof ResizeObserver !== "function" || typeof sheet.animate !== "function" || matchMedia(STILL).matches) return;
    let was = sheet.offsetHeight;
    const watch = new ResizeObserver(() => {
      const by = sheet.offsetHeight - was;
      was += by;
      // (under a finger that pulls it, it stays there)
      if (by < LITTLE || sheet.style.transform) return;
      // (still on its way up, it goes on from where it is)
      const at = new DOMMatrixReadOnly(getComputedStyle(sheet).transform).m42;
      sheet.animate([{ transform: `translateY(${at + by}px)` }, { transform: "none" }], { duration: ms("--dur-enter"), easing: token("--ease-out") });
    });
    watch.observe(sheet);
    return () => watch.disconnect();
  }, []);
  return <i hidden ref={mark} />;
}
