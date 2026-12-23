// A row that slides sideways, with a mouse (T99): a wheel only goes up and down, so the row under the pointer gets an
// arrow at each end that has more, as far as the row goes. One pair for every row of the page (those nav.ts keeps the
// places of, and the ones that start over with their page), fetched only by a computer (main.tsx, my.tsx): a finger
// slides a row itself, and the keyboard goes from one thing in it to the next, which brings each in sight.
import { t, type Key } from "../i18n";

const EDGE = 4;
const ROWS = "[data-scroll-row], .goods-row, .stores-row, .again, .fill-row, .shots, .gallery-track";

export function rowArrows(): void {
  const pair = document.createElement("div");
  pair.className = "row-arrows";
  pair.setAttribute("aria-hidden", "true");
  let row: HTMLElement | null = null;
  const button = (by: 1 | -1, word: Key) => {
    const one = document.createElement("button");
    one.type = "button";
    one.tabIndex = -1;
    one.className = "row-arrow";
    one.title = t(word);
    one.innerHTML = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="${by < 0 ? "M14.5 5.500L8 12l6.500 6.500" : "M9.500 5.500L16 12l-6.500 6.500"}"/></svg>`;
    one.addEventListener("click", () => {
      row?.scrollBy({ left: by * row.clientWidth * 0.8, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    });
    pair.append(one);
    return one;
  };
  const [back, on] = [button(-1, "rowBack"), button(1, "rowOn")];

  /** Where the row is now, and which of its ends has more. */
  const place = () => {
    if (!row?.isConnected) return leave();
    const box = row.getBoundingClientRect();
    const [left, right] = [Math.max(0, box.left), Math.min(document.documentElement.clientWidth, box.right)];
    const end = row.scrollWidth - row.clientWidth;
    back.hidden = row.scrollLeft <= EDGE;
    on.hidden = row.scrollLeft >= end - EDGE;
    pair.style.top = `${box.top + box.height / 2}px`;
    pair.style.left = `${left}px`;
    pair.style.width = `${right - left}px`;
  };
  const leave = () => {
    row?.removeEventListener("scroll", place);
    row = null;
    pair.remove();
  };
  document.addEventListener("pointerover", (event) => {
    if (event.pointerType !== "mouse" || !(event.target instanceof Element) || pair.contains(event.target)) return;
    const over = event.target.closest<HTMLElement>(ROWS);
    if (over === row) return;
    if (row) leave();
    if (!over || over.scrollWidth - over.clientWidth <= EDGE || getComputedStyle(over).overflowX === "visible") return;
    row = over;
    row.addEventListener("scroll", place, { passive: true });
    document.body.append(pair);
    place();
  });
  // (the page moves under it, or the pointer leaves the window)
  addEventListener("scroll", () => row && place(), { passive: true });
  document.documentElement.addEventListener("pointerleave", leave);
}
