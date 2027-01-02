/**
 * A ledger's little world, turned with a finger (2026-12-21): it stands on a turntable, after all. Its
 * front edge goes with the finger; let go, it runs on, slows down, and comes round to face you again.
 * It turns once by itself when there is something to turn for (`turnFor`: an expense just recorded,
 * the seal coming down), and gives a little the first time a phone sees it, to say that it will.
 *
 * It is 48 pictures of the world, all the way round (tools/split/worlds: spin.py, turns.py), on one
 * sheet of some 350 KB. That is fetched once the page has settled (a phone that saves data, or a slow
 * connection, waits until the world is touched), and until then, and whenever it faces you, what shows
 * is the still picture, which is the sharper of the two. A phone too old for the sheet's format, or
 * with no signal, simply keeps the still one. With less motion it follows the finger the same, turns
 * for nothing else, and is back when it's let go.
 */
import { useEffect, useRef, type RefObject } from "react";
import { reduced } from "../lib/motion";
import { haptic } from "../lib/sound";
import { tokenMs } from "../ui/tokenTime";
import { axis, coast, SLOP, spring, trail } from "./gesture";
import { WorldPicture } from "./World";
import type { World } from "./worlds";

const sheetOf = (world: World) => new URL(`./worlds/${world}-turn.avif`, import.meta.url).href;
/** How the sheet is laid out (turns.py): the first is the world as it faces you, each next one a step round. */
const FRAMES = 48;
const ACROSS = 8;
const STEP = 360 / FRAMES;
/** The turntable's edge at the front, as a part of the picture's width from its middle: what a finger on it moves. */
const EDGE = 0.43;
/** How much of its speed it keeps, each millisecond it runs on. */
const KEEP = 0.9965;
/** A notch you feel, this often round. */
const NOTCH = 30;

type Sheet = HTMLImageElement | ImageBitmap;

/** A world's sheet, ready to draw from; null when it can't be had. */
async function fetched(world: World): Promise<Sheet | null> {
  // (from its bytes, a browser unpacks it beside the page, not in it: made from an <img> it stopped a
  // slow phone for 150 ms, just when somebody had looked around and tapped 结清. As a bitmap it stays
  // unpacked, too: the first frame drawn long after doesn't stop to unpack it again)
  try {
    const r = await fetch(sheetOf(world));
    if (r.ok) return await createImageBitmap(await r.blob());
  } catch {
    // (no signal, or a phone that makes no bitmaps from bytes: the way every phone knows)
  }
  const img = new Image();
  img.src = sheetOf(world);
  return img.decode().then(
    () => img,
    () => null,
  );
}

/** The last two are kept while the page is open (each is a good 20 MB unpacked): the same world on the next view is there at once. */
const sheets = new Map<World, Promise<Sheet | null>>();
function sheet(world: World): Promise<Sheet | null> {
  const kept = sheets.get(world);
  if (kept) return kept;
  const got = fetched(world).then((s) => {
    // (no signal just now: asked for again the next time it is wanted)
    if (!s) sheets.delete(world);
    return s;
  });
  if (sheets.size >= 2) sheets.delete(sheets.keys().next().value!);
  sheets.set(world, got);
  return got;
}

/** Is this a time to fetch something nobody has asked for yet? */
function plenty(): boolean {
  const line = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  return !line?.saveData && !/2g|3g/.test(line?.effectiveType ?? "");
}

/** The worlds that have said hello since the page was opened: once each is enough. */
const greeted = new Set<World>();

/** What else can turn it: to so many degrees from the front, at once (回顾 turns it as it is scrolled). */
export type Turner = { to: (deg: number) => void };

export function TurningWorld({ world, big, turnFor, turner }: { world: World; big?: boolean; /** something to turn once for: each new value that isn't nothing */ turnFor?: unknown; /** turned from outside */ turner?: RefObject<Turner | null> }) {
  const box = useRef<HTMLSpanElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const turn = useRef<ReturnType<typeof turning> | null>(null);
  useEffect(() => {
    const t = turning(box.current!, canvas.current!, world, !!turner);
    turn.current = t;
    if (turner) turner.current = t;
    return () => {
      turn.current = null;
      if (turner) turner.current = null;
      t.off();
    };
  }, [world, turner]);
  useEffect(() => {
    if (turnFor) void turn.current?.round();
  }, [turnFor]);
  return (
    <span className="split-turning" ref={box}>
      <WorldPicture world={world} big={big} />
      <canvas ref={canvas} aria-hidden="true" />
    </span>
  );
}

/** What turns it: the finger, what it does by itself, and drawing whichever of its pictures faces that way. */
function turning(box: HTMLSpanElement, canvas: HTMLCanvasElement, world: World, led: boolean) {
  let pictures: Sheet | null = null;
  let gone = false;
  /** how far round it is, in degrees: 0 faces you */
  let at = 0;
  let frame = 0;
  const show = (deg: number) => {
    at = deg;
    const side = ((Math.round(deg / STEP) % FRAMES) + FRAMES) % FRAMES;
    // (facing you, it is the still picture: the same one, and sharper)
    const turned = !!pictures && side !== 0;
    box.classList.toggle("is-turning", turned);
    if (!pictures || !turned || canvas.dataset.side === String(side)) return;
    canvas.dataset.side = String(side);
    const size = pictures.width / ACROSS;
    const g = canvas.getContext("2d")!;
    g.clearRect(0, 0, size, size);
    g.drawImage(pictures, (side % ACROSS) * size, Math.floor(side / ACROSS) * size, size, size, 0, 0, size, size);
  };
  const stop = () => cancelAnimationFrame(frame);
  /** Round to the front again, from `from` degrees short of it (below 0) or past it, already going at `speed` degrees a millisecond. */
  const home = (from: number, speed: number) => {
    stop();
    if (reduced()) return show(0);
    const go = spring(from, speed, tokenMs("--dur-emphasis") * 3.5);
    const t0 = performance.now();
    frame = requestAnimationFrame(function step(t) {
      const now = go(Math.max(0, t - t0));
      if (Math.abs(now.at) < 0.6 && Math.abs(now.speed) < 0.01) return show(0);
      show(now.at);
      frame = requestAnimationFrame(step);
    });
  };
  const load = async () => {
    if (pictures) return;
    const got = await sheet(world);
    if (gone || !got || pictures) return;
    pictures = got;
    canvas.width = canvas.height = got.width / ACROSS;
    show(at);
  };

  // it will turn, and the first time it can it says so (one that is turned from outside is wanted at once, and says nothing)
  let timer = window.setTimeout(async () => {
    if (!plenty()) return;
    await load();
    if (led || gone || !pictures || held || at !== 0 || greeted.has(world)) return;
    greeted.add(world);
    home(0, 0.22);
  }, led ? 0 : tokenMs("--dur-emphasis") * 4);

  // the finger
  let held: { id: number; x: number; y: number; from: number; per: number; across: boolean; notch: number; path: ReturnType<typeof trail> } | null = null;
  let turnedAt = -Infinity;
  const down = (e: PointerEvent) => {
    if (!e.isPrimary || e.button !== 0) return;
    void load();
    // (one still going round is caught where it is)
    stop();
    held = { id: e.pointerId, x: e.clientX, y: e.clientY, from: at, per: 180 / Math.PI / (EDGE * box.getBoundingClientRect().width), across: false, notch: 0, path: trail() };
    held.path.add(e.timeStamp, e.clientX, e.clientY);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  };
  const move = (e: PointerEvent) => {
    if (!held || e.pointerId !== held.id) return;
    held.path.add(e.timeStamp, e.clientX, e.clientY);
    if (!held.across) {
      const way = axis(e.clientX - held.x, e.clientY - held.y);
      if (way === "y") return up(e);
      if (!way) return;
      held.across = true;
      held.x += Math.sign(e.clientX - held.x) * SLOP;
      greeted.add(world);
    }
    const deg = held.from + (e.clientX - held.x) * held.per;
    const notch = Math.round((deg - held.from) / NOTCH);
    if (pictures && notch !== held.notch) {
      held.notch = notch;
      haptic(5);
    }
    show(deg);
  };
  const unhook = () => {
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", up);
    window.removeEventListener("pointercancel", up);
  };
  const up = (e: PointerEvent) => {
    const h = held;
    if (!h || e.pointerId !== h.id) return;
    held = null;
    unhook();
    if (h.across) turnedAt = e.timeStamp;
    const speed = h.across && e.type === "pointerup" ? h.path.speed(e.timeStamp).x * h.per : 0;
    // (it stops at the front nearest to where it would have run to)
    home(at - Math.round((at + coast(speed, KEEP)) / 360) * 360, speed);
  };
  // (turned isn't tapped: the button it is on doesn't hear of the click that a mouse let go makes. A tap right after is a tap)
  const click = (e: MouseEvent) => {
    if (e.timeStamp - turnedAt > 80) return;
    e.stopPropagation();
    e.preventDefault();
  };
  // (the page holds still under a finger going across: a browser that took the throw as its own would swallow the next tap)
  const hold = (e: TouchEvent) => {
    if (held?.across && e.cancelable) e.preventDefault();
  };
  box.addEventListener("pointerdown", down);
  box.addEventListener("click", click, true);
  box.addEventListener("touchmove", hold, { passive: false });
  return {
    to: (deg: number) => {
      stop();
      show(deg);
    },
    /** Once round, by itself. */
    round: async () => {
      if (reduced() || held) return;
      window.clearTimeout(timer);
      timer = 0;
      greeted.add(world);
      await load();
      if (!gone && pictures && !held) home(-360, 0);
    },
    off: () => {
      gone = true;
      window.clearTimeout(timer);
      stop();
      unhook();
      box.classList.remove("is-turning");
      delete canvas.dataset.side;
      box.removeEventListener("pointerdown", down);
      box.removeEventListener("click", click, true);
      box.removeEventListener("touchmove", hold);
    },
  };
}
