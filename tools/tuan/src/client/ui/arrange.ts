// A list put in order by hand (送货路线, T115). A row is taken by its handle and is the finger from then on; the others make
// room as it passes them, their numbers with them; near the top or the bottom of the screen the page goes along. With a
// keyboard, the arrows move a row from its handle. And whenever the order changes some other way (worked out again, a row
// put in or taken out), every row slides from where it was. Rows are marked data-row, their numbers data-n.
import { useLayoutEffect, useRef } from "preact/hooks";
import { tick } from "./haptic";

const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const token = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

/** How near the edge of what's seen the page begins to go along, and how fast it goes at the very edge (px a frame). */
const EDGE = 88;
const FAST = 13;
/** Past the ends of the list a row follows this much of the finger. */
const GIVES = 0.2;

interface Held {
  row: HTMLElement;
  rows: { el: HTMLElement; id: string; top: number; height: number }[];
  at: number;
  to: number;
  y: number;
  startY: number;
  scroll: number;
  frame: number;
  let: () => void;
}

/** `ids`: the rows as they stand, in every list under `root`. `onOrder`: the taken row's own list, as it was left. */
export function useArrange(ids: readonly string[], onOrder: (ids: string[]) => void) {
  const root = useRef<HTMLDivElement>(null);
  const was = useRef(new Map<string, number>());
  const held = useRef<Held | null>(null);
  const quick = useRef(false);
  const focus = useRef<string | null>(null);
  const order = useRef(onOrder);
  order.current = onOrder;

  const rowsIn = (el: ParentNode | null) => [...(el?.querySelectorAll<HTMLElement>("[data-row]") ?? [])];
  /** Each row to its place, from where it last was seen. */
  function settle() {
    const [span, easing] = [parseFloat(token(quick.current ? "--dur-enter" : "--dur-emphasis")) || 200, token("--ease-out") || "ease-out"];
    quick.current = false;
    const now = new Map<string, number>();
    for (const row of rowsIn(root.current)) {
      const id = row.dataset.row!;
      const top = row.getBoundingClientRect().top + scrollY;
      const from = was.current.get(id);
      now.set(id, top);
      if (from !== undefined && Math.abs(from - top) > 1 && !reduced()) row.animate([{ transform: `translateY(${from - top}px)` }, { transform: "none" }], { duration: span, easing });
    }
    was.current = now;
  }
  useLayoutEffect(() => {
    if (held.current) return;
    settle();
    if (focus.current !== null) rowsIn(root.current).find((row) => row.dataset.row === focus.current)?.querySelector<HTMLElement>("[data-grip]")?.focus();
    focus.current = null;
  }, [ids.join("\n")]);
  useLayoutEffect(() => () => held.current?.let(), []);

  /** Where the taken row is, and what it has passed. */
  function place(now: Held) {
    const { rows, at, row } = now;
    const [mine, last] = [rows[at], rows[rows.length - 1]];
    const by = now.y - now.startY + (scrollY - now.scroll);
    const [least, most] = [rows[0].top - mine.top, last.top + last.height - mine.top - mine.height];
    row.style.transform = `translateY(${by < least ? least + (by - least) * GIVES : by > most ? most + (by - most) * GIVES : by}px)`;
    // (it has passed one once its own edge is over the other's middle)
    const [top, bottom] = [mine.top + by, mine.top + by + mine.height];
    const to = at + rows.filter((one, n) => n > at && bottom > one.top + one.height / 2).length - rows.filter((one, n) => n < at && top < one.top + one.height / 2).length;
    if (to === now.to) return;
    now.to = to;
    tick();
    const gap = rows.length > 1 ? rows[1].top - rows[0].top - rows[0].height : 0;
    rows.forEach(({ el }, n) => {
      const shift = n === at ? 0 : n > at && n <= to ? -1 : n < at && n >= to ? 1 : 0;
      if (n !== at) el.style.transform = shift ? `translateY(${shift * (mine.height + gap)}px)` : "";
      number(el, (n === at ? to : n + shift) + 1);
    });
  }
  // (Preact's own piece of text: it goes on from here)
  function number(el: HTMLElement, n: number) {
    const said = el.querySelector("[data-n]")?.firstChild;
    if (said) (said as Text).data = String(n);
  }

  function take(event: PointerEvent) {
    if (!event.isPrimary || event.button !== 0 || held.current) return;
    const grip = event.currentTarget as HTMLElement;
    const row = grip.closest<HTMLElement>("[data-row]");
    if (!row?.parentElement) return;
    const its = rowsIn(row.parentElement);
    for (const one of its) for (const moving of one.getAnimations()) moving.finish();
    const rows = its.map((el) => ({ el, id: el.dataset.row!, top: el.getBoundingClientRect().top + scrollY, height: el.offsetHeight }));
    const at = its.indexOf(row);
    grip.setPointerCapture(event.pointerId);
    const list = row.parentElement;
    const over = new AbortController();
    const now: Held = { row, rows, at, to: at, y: event.clientY, startY: event.clientY, scroll: scrollY, frame: 0, let: () => leave(false) };
    held.current = now;
    row.dataset.held = "";
    list.dataset.arranging = "";
    tick();
    // (what covers the bottom of the page isn't where the list is seen)
    const foot = document.querySelector<HTMLElement>(".dock")?.offsetHeight ?? 0;
    const along = () => {
      const [above, below] = [EDGE - now.y, now.y - (innerHeight - foot - EDGE)];
      const speed = above > 0 ? -Math.min(1, above / EDGE) : below > 0 ? Math.min(1, below / EDGE) : 0;
      if (speed) {
        scrollBy({ top: speed * FAST, behavior: "instant" });
        place(now);
      }
      now.frame = requestAnimationFrame(along);
    };
    now.frame = requestAnimationFrame(along);
    /** Let go (`keep`), or put back. Every row goes to its new place from where it's seen now. */
    function leave(keep: boolean) {
      over.abort();
      cancelAnimationFrame(now.frame);
      held.current = null;
      if (!keep) now.to = at;
      was.current = new Map(rowsIn(root.current).map((one) => [one.dataset.row!, one.getBoundingClientRect().top + scrollY]));
      rows.forEach(({ el }, n) => {
        el.style.transform = "";
        // (each row's own number again: they're drawn anew where the order is another)
        number(el, n + 1);
      });
      delete row!.dataset.held;
      delete list.dataset.arranging;
      quick.current = true;
      if (now.to === at) return settle();
      const next = rows.map((one) => one.id);
      next.splice(now.to, 0, ...next.splice(at, 1));
      tick();
      order.current(next);
    }
    const { signal } = over;
    grip.addEventListener("pointermove", (move) => {
      now.y = move.clientY;
      place(now);
    }, { signal });
    grip.addEventListener("pointerup", () => leave(true), { signal });
    grip.addEventListener("pointercancel", () => leave(false), { signal });
    grip.addEventListener("lostpointercapture", () => leave(true), { signal });
    addEventListener("keydown", (key) => key.key === "Escape" && leave(false), { signal });
  }
  function keys(event: KeyboardEvent) {
    const by = event.key === "ArrowUp" ? -1 : event.key === "ArrowDown" ? 1 : 0;
    const row = (event.currentTarget as HTMLElement).closest<HTMLElement>("[data-row]");
    if (!by || !row?.parentElement || held.current) return;
    event.preventDefault();
    const its = rowsIn(row.parentElement).map((one) => one.dataset.row!);
    const at = its.indexOf(row.dataset.row!);
    if (at + by < 0 || at + by >= its.length) return;
    [its[at], its[at + by]] = [its[at + by], its[at]];
    focus.current = row.dataset.row!;
    quick.current = true;
    order.current(its);
  }
  return { root, grip: { onPointerDown: take, onKeyDown: keys, "data-grip": "" } };
}
