// How much height the browser leaves a phone's page. Safari with both of its bars leaves an iPhone
// 664 of its 844 pixels, and the evening, the time most people meet, would be under the button. So the
// filling page gives up some of what's over the grid ("short"), or, on a small phone, its big title,
// which goes up into the bar ("tight"). Measured when the page opens and when the phone is turned, not
// as the browser's bars come and go: nothing on the page jumps while it is scrolled.
import { useEffect, useState } from "preact/hooks";

export type Room = "tight" | "short" | "plenty";

/** What fits in `height` pixels, on a page `width` wide whose text is `text` times its usual size. */
export function roomFor(width: number, height: number, text = 1): Room {
  if (width >= 900) return "plenty";
  const room = height / text;
  return room < 636 ? "tight" : room < 706 ? "short" : "plenty";
}

let now: Room = "plenty";
let width = 0;
/** The page's height when it opened, with the browser's bars showing. */
let height = 0;
const heard = new Set<() => void>();

function measure() {
  if (innerWidth === width) return;
  [width, height] = [innerWidth, innerHeight];
  const root = document.documentElement;
  now = roomFor(width, height, parseFloat(getComputedStyle(root).fontSize) / 16 || 1);
  root.dataset.room = now;
  for (const tell of heard) tell();
}

/** Measure now, and whenever the page gets another width. */
export function watchRoom() {
  measure();
  addEventListener("resize", measure);
}

export const viewHeight = (): number => height || innerHeight;

export function useRoom(): Room {
  const [room, set] = useState(now);
  useEffect(() => {
    const tell = () => set(now);
    tell();
    heard.add(tell);
    return () => void heard.delete(tell);
  }, []);
  return room;
}
