/**
 * Names whole on the TV (Dec 22). A song's name is what a room reads from the sofa, and a third of our
 * own songs' were cut there: "BIRDS OF …". A name a little too long is set a little smaller. One longer
 * than that has its row to itself, its singer under it (under the screen), or goes on to a second row
 * (the songs that come next). Only then is anything cut. Measured with a canvas in the words' own type:
 * nothing more on the page, and a TV's browser draws the words once.
 */
import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";

/** on two rows, and how big against its own size */
export type Fitted = { two: boolean; k: number };
const WHOLE: Fitted = { two: false, k: 1 };

/** A name and its singer beside it. `two`: they stood on two rows already (a song's layout stays as it came on). */
export function fitBeside(room: number, name: number, singer: number, gap: number, two = false): Fitted {
  if (room <= 0 || name <= 0) return WHOLE;
  if (!singer) return { two: false, k: Math.min(1, Math.max(0.56, room / name)) };
  const k = room / (name + gap + singer);
  return !two && k >= 0.86 ? { two: false, k: Math.min(1, k) } : { two: true, k: Math.min(0.8, Math.max(0.5, room / name)) };
}
/** A name alone on its row; `wrap`: it may go on to a second one. */
export function fitAlone(room: number, name: number, wrap = false): Fitted {
  if (room <= 0 || name <= room) return WHOLE;
  const k = room / name;
  return wrap && k < 0.84 ? { two: true, k: Math.min(0.88, Math.max(0.68, (room / name) * 1.7)) } : { two: false, k: Math.max(0.56, k) };
}

let pen: CanvasRenderingContext2D | null = null;
/** How wide the words are in this element's type, at its own size (`--px`). */
function widthOf(el: Element, text: string): number {
  pen ??= document.createElement("canvas").getContext("2d");
  if (!pen || !text) return 0;
  const c = getComputedStyle(el);
  const now = parseFloat(c.fontSize);
  const px = parseFloat(c.getPropertyValue("--px")) || now;
  pen.font = `${c.fontWeight} ${px}px ${c.fontFamily}`;
  const wide = pen.measureText(text).width + ((parseFloat(c.letterSpacing) || 0) / now) * px * Array.from(text).length;
  // (the page sets a sliver of air between Chinese and Latin; the canvas doesn't)
  return Math.ceil(wide * (/[\u3400-\u9fff]/.test(text) && /[a-z0-9]/i.test(text) ? 1.045 : 1.01));
}
const same = (a: Fitted, b: Fitted) => (a.two === b.two && Math.abs(a.k - b.k) < 0.004 ? a : b);
const sized = (f: Fitted): CSSProperties | undefined => (f.k < 1 ? ({ "--fit": f.k.toFixed(3) } as CSSProperties) : undefined);
/** now, once the fonts are in, and when `box` gets another width */
function whenever(run: () => void, box?: Element | null): () => void {
  let live = true;
  const again = () => live && run();
  run();
  void document.fonts?.ready.then(again);
  const eye = box && typeof ResizeObserver === "function" ? new ResizeObserver(again) : null;
  if (box) eye?.observe(box);
  return () => {
    live = false;
    eye?.disconnect();
  };
}

/** The song under the screen: its name, and who sings it (give it a `key`: another song starts afresh). */
export function SongName({ title, artist }: { title: string; artist: string }) {
  const box = useRef<HTMLSpanElement>(null);
  const [f, setF] = useState(WHOLE);
  useLayoutEffect(
    () =>
      whenever(() => {
        const el = box.current;
        const b = el?.querySelector("b");
        if (!el || !b) return;
        const singer = el.querySelector(":scope > span");
        const name = widthOf(b, title);
        const by = singer ? widthOf(singer, artist) : 0;
        setF((was) => same(was, fitBeside(el.clientWidth, name, by, 20, was.two)));
      }, box.current),
    [title, artist],
  );
  return (
    <span ref={box} className={f.two ? "tvx-now-text is-two" : "tvx-now-text"} style={sized(f)}>
      <b>{title}</b>
      {artist && <span>{artist}</span>}
    </span>
  );
}

/** A name in a row `room` wide (the stage's own px). */
export function RowName({ text, room, wrap = false }: { text: string; room: number; wrap?: boolean }) {
  const ref = useRef<HTMLElement>(null);
  const [f, setF] = useState(WHOLE);
  useLayoutEffect(
    () =>
      whenever(() => {
        const el = ref.current;
        if (el) setF((was) => same(was, fitAlone(room, widthOf(el, text), wrap)));
      }),
    [text, room, wrap],
  );
  return (
    <b ref={ref} className={f.two ? "is-two" : undefined} style={sized(f)}>
      {text}
    </b>
  );
}
