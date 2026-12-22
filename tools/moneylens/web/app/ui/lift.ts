// What a press opens stays where the finger is, and comes into sight. Another part of the page closing at the same
// moment would otherwise carry it off (Chrome holds a page still by itself; Safari does not), and what opens at the foot
// of a phone's screen would open behind the bar.

/** Where a thing stands on the screen, to be held there across a change: `hold(thing)`, the change, then `held()`. */
export function hold(thing: Element): () => void {
  const was = thing.getBoundingClientRect().top;
  return () => {
    const by = thing.getBoundingClientRect().top - was;
    if (Math.abs(by) > 0.5) scrollBy({ top: by, behavior: "instant" });
  };
}

/** Lifts the page until `part` is in sight over a phone's bottom bar, but `head` never past the bar at the top. */
export function lift(head: Element, part: Element): void {
  const nav = matchMedia("(min-width: 900px)").matches ? null : document.querySelector(".nav");
  const floor = (nav?.getBoundingClientRect().top ?? innerHeight) - 12;
  const ceiling = (document.querySelector(".bar")?.getBoundingClientRect().bottom ?? 0) + 8;
  const by = Math.min(part.getBoundingClientRect().bottom - floor, head.getBoundingClientRect().top - ceiling);
  if (by > 0) scrollBy({ top: by, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
}
