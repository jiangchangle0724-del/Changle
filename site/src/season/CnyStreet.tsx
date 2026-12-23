import { ImageDown } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent, type ReactNode } from "react";
import { ART } from "../lib/art";
import { reduced } from "../lib/motion";
import { haptic } from "../lib/sfx";
import { openSky, type Sky } from "../online/fire/sky";
import { boom } from "../online/fire/sound";
import { Guest } from "../online/table/Guest";
import type { Mood } from "../online/table/mood";
import { useStore } from "../store";
import { Button } from "../ui/Button";
import { hang, type Street } from "./crackers";
import { lion, open as openSound } from "./cnySound";
import { cny, LUCK } from "./cnyText";
import type { Someone } from "./NyeSky";
import { nye } from "./nyeText";

/** the envelopes, in an order of tonight's own: nobody at the table gets the same one twice until all have been out */
const shuffled = () => LUCK.map((_, i) => i).sort(() => Math.random() - 0.5);

/** where they hang: beside the numbers on a phone (from above the way back and the languages: bare rope behind those), at the edges of one held sideways, two on each side where there is room */
const HANG = {
  phone: { at: [0.105, 0.895], reach: 0.6, bare: 52 },
  side: { at: [0.03, 0.97], reach: 0.62, bare: 12 },
  wide: { at: [0.055, 0.15, 0.85, 0.945], reach: 0.57, bare: 0 },
};
const roomNow = (): keyof typeof HANG => (innerHeight <= 480 && innerWidth > innerHeight ? "side" : innerWidth >= 900 ? "wide" : "phone");

/** ms: a rocket's climb (online/fire/sky.ts), and a string's fuse (crackers.ts) */
const CLIMB = 620;
const FUSE = 380;

type Drawn = { n: number; /** where it was caught, from the middle of the scene */ x: number; y: number; key: number };

/** What an envelope says: four words to wish by, and something to do at the table. The wish can go to the family, as a card with everyone here on it (`onCard`). */
function Slip({ drawn, onClose, onCard }: { drawn: Drawn; onClose: () => void; onCard?: (n: number) => Promise<unknown> }) {
  const { lang, tr } = useStore();
  const { wish, en, task } = LUCK[drawn.n];
  const slip = useRef<HTMLButtonElement>(null);
  const [card, setCard] = useState<"busy" | "failed">();
  useEffect(() => slip.current?.focus({ preventScroll: true }), []);
  const make = () => {
    setCard("busy");
    onCard!(drawn.n).then(
      () => setCard(undefined),
      () => setCard("failed"),
    );
  };
  return (
    <div className="cny-slip" style={{ "--x": `${drawn.x}px`, "--y": `${drawn.y}px` } as CSSProperties} onKeyDown={(e) => e.key === "Escape" && onClose()}>
      <button ref={slip} type="button" className="cny-envelope" onClick={onClose}>
        <img src={`${ART}/cny/open.webp`} alt="" width={600} height={660} draggable={false} />
        <span className="cny-wish">
          <strong lang="zh-CN">{wish}</strong>
          {lang === "en" && <small>{en}</small>}
        </span>
        <span className="cny-task">
          <b>{tr(task)}</b>
          <small>{tr(cny.keep)}</small>
        </span>
      </button>
      {onCard && (
        <Button icon={ImageDown} busy={card === "busy"} onClick={make}>
          {tr(card === "failed" ? nye.failed : cny.card)}
        </Button>
      )}
    </div>
  );
}

/**
 * Chinatown on the night of the Lunar New Year: the gate on Pender Street, whoever is here in front of it, and
 * strings of firecrackers to light. A tap lights one; envelopes come down after it, with something in them for
 * whoever catches one. `grand`: it is midnight, and everything goes: the strings, the sky behind the roofs, the drums.
 * `soon`: the last second before it, in which the fuses are lit and the rockets climb, so that the first bang is midnight.
 */
export function CnyStreet({ crew, grand, soon = false, tv = false, hold = false, onCard, children }: { crew: Someone[]; grand: boolean; soon?: boolean; tv?: boolean; /** the last minute: nothing goes off by itself, nothing says what a tap does */ hold?: boolean; onCard?: (n: number) => Promise<unknown>; children: ReactNode }) {
  const { sound, tr } = useStore();
  const root = useRef<HTMLDivElement>(null);
  const air = useRef<HTMLCanvasElement>(null);
  const ground = useRef<HTMLCanvasElement>(null);
  const far = useRef<HTMLCanvasElement>(null);
  const street = useRef<Street | null>(null);
  const calm = useMemo(reduced, []);
  const [room, setRoom] = useState(() => (tv ? "wide" : roomNow()));
  const [now, setNow] = useState<"hangs" | "burns" | "falls">("hangs");
  const [drawn, setDrawn] = useState<Drawn | null>(null);
  /** what a tap does has been found out: how to light one, how to catch one */
  const [knows, setKnows] = useState({ light: tv, catch: tv });
  const deck = useRef<number[]>([]);
  const heard = useRef(tv);
  const live = useRef({ grand, sound, hold });
  live.current = { grand, sound, hold };
  const timer = useRef(0);

  const draw = (x: number, y: number) => {
    deck.current = deck.current.length ? deck.current : shuffled();
    const n = deck.current.pop()!;
    if (live.current.sound) openSound();
    haptic([10, 40, 16]);
    setDrawn({ n, x, y, key: performance.now() });
    setKnows((k) => ({ ...k, catch: true }));
  };
  const caught = useRef(draw);
  caught.current = draw;

  useEffect(() => {
    if (tv) return;
    const on = () => setRoom(roomNow());
    addEventListener("resize", on);
    return () => removeEventListener("resize", on);
  }, [tv]);

  // the strings, for as long as anyone can see them
  useEffect(() => {
    let seen = false;
    const start = () => {
      if (street.current || !air.current || !ground.current) return;
      const box = air.current;
      street.current = hang(box, ground.current, {
        ...HANG[room],
        ground: 0.86,
        still: calm,
        light: (navigator.hardwareConcurrency ?? 8) <= 4,
        sound: () => live.current.sound && (heard.current || live.current.grand),
        onLit: () => setNow("burns"),
        onBang: () => !tv && heard.current && haptic(6),
        onSpent: () => {
          street.current?.rain(live.current.grand ? 2 : tv ? 2 : 4);
          setNow("falls");
          window.clearTimeout(timer.current);
          timer.current = window.setTimeout(() => setNow("hangs"), 6500);
        },
        onCaught: (x, y) => caught.current(x - box.offsetWidth / 2, y - box.offsetHeight / 2),
      });
    };
    const stop = () => {
      street.current?.stop();
      street.current = null;
    };
    const look = () => (seen && !document.hidden ? start() : stop());
    const eye = new IntersectionObserver(([e]) => {
      seen = e.isIntersecting;
      look();
    });
    eye.observe(root.current!);
    const size = new ResizeObserver(() => street.current?.resize());
    size.observe(root.current!);
    document.addEventListener("visibilitychange", look);
    return () => {
      eye.disconnect();
      size.disconnect();
      document.removeEventListener("visibilitychange", look);
      window.clearTimeout(timer.current);
      stop();
    };
  }, [calm, tv, room]);

  // the big screen lights one now and then; its remote's OK lights one too
  useEffect(() => {
    if (!tv || calm) return;
    let t = 0;
    const next = () => {
      t = window.setTimeout(() => {
        if (!live.current.hold && !live.current.grand) {
          heard.current = false;
          street.current?.light();
        }
        next();
      }, 45_000 + Math.random() * 40_000);
    };
    next();
    const key = (e: KeyboardEvent) => {
      if ((e.key !== "Enter" && e.key !== " ") || (e.target as Element).closest?.("button, a")) return;
      e.preventDefault();
      heard.current = true;
      street.current?.light();
    };
    addEventListener("keydown", key);
    return () => {
      window.clearTimeout(t);
      removeEventListener("keydown", key);
    };
  }, [tv, calm]);

  useEffect(() => {
    if (grand && live.current.sound) lion();
  }, [grand]);
  // midnight: every string there is and the next ones after it, envelopes all the while, and the sky behind the roofs
  const midnight = soon || grand;
  const early = useRef(soon);
  early.current = soon;
  useEffect(() => {
    if (!midnight || calm || !far.current) return;
    heard.current = true;
    /** ms until it is (a page opened later in the night has it all at once) */
    const left = early.current ? 1000 : 0;
    const sky: Sky = openSky(far.current, { water: 1.5, light: (navigator.hardwareConcurrency ?? 8) <= 4, onOpen: (b) => live.current.sound && boom(b.size * 0.7) });
    const timers = new Set<number>();
    const every = (from: number, to: number, what: () => void) => {
      const id = window.setTimeout(() => {
        timers.delete(id);
        if (!document.hidden) what();
        every(from, to, what);
      }, from + Math.random() * (to - from));
      timers.add(id);
    };
    const then = (ms: number, what: () => void) => timers.add(window.setTimeout(what, Math.max(0, ms)));
    then(left - FUSE, () => street.current?.light("all"));
    then(left, () => street.current?.rain(8));
    const send = (x: number, y: number, size: number) => {
      const [w, h] = [far.current?.offsetWidth ?? 1, far.current?.offsetHeight ?? 1];
      const color = ["#ffd36b", "#ff5a4a", "#ffb03a", "#ff8fb0"][Math.floor(Math.random() * 4)];
      sky.launch({ from: [w * (0.3 + Math.random() * 0.4), h * 0.7], to: [w * x, h * y], color, size });
    };
    [0.5, 0.28, 0.72, 0.1, 0.9].forEach((x, i) => then(left - CLIMB + i * 45, () => send(x, 0.1 + Math.abs(x - 0.5) * 0.4, 1.1)));
    every(700, 1500, () => street.current?.light());
    every(1100, 2000, () => street.current?.rain(1));
    every(420, 1100, () => send(0.08 + Math.random() * 0.84, 0.1 + Math.random() * 0.3, 0.7 + Math.random() * 0.45));
    const resize = () => sky.resize();
    addEventListener("resize", resize);
    return () => {
      timers.forEach((id) => window.clearTimeout(id));
      removeEventListener("resize", resize);
      sky.stop();
      far.current?.getContext("2d")?.clearRect(0, 0, 9999, 9999);
    };
  }, [midnight, calm]);

  /** (with less motion nothing burns or falls: an envelope opens where the finger is) */
  const light = (x?: number) => {
    heard.current = true;
    setKnows((k) => ({ ...k, light: true }));
    setDrawn(null);
    haptic(10);
    if (calm) return draw(0, 0);
    street.current?.light(x);
  };
  const onClick = (e: MouseEvent) => {
    if ((e.target as Element).closest("button, a")) return;
    if (drawn) return setDrawn(null);
    const canvas = air.current!;
    const box = canvas.getBoundingClientRect();
    const k = canvas.offsetWidth / box.width;
    const x = (e.clientX - box.left) * k;
    heard.current = true;
    if (calm) return light();
    const did = street.current?.tap(x, (e.clientY - box.top) * k);
    if (did === "lit") {
      haptic(10);
      setKnows((k) => ({ ...k, light: true }));
    }
  };

  // a finger (or the mouse) that goes by swings what hangs there
  const from = useRef<{ x: number; t: number } | null>(null);
  const onMove = (e: PointerEvent) => {
    const canvas = air.current;
    const was = from.current;
    from.current = { x: e.clientX, t: e.timeStamp };
    if (!canvas || !was || e.timeStamp <= was.t || e.timeStamp - was.t > 120) return;
    const box = canvas.getBoundingClientRect();
    const k = canvas.offsetWidth / box.width;
    street.current?.push((e.clientX - box.left) * k, (e.clientY - box.top) * k, (((e.clientX - was.x) * k) / (e.timeStamp - was.t)) * 1000);
  };
  const off = () => (from.current = null);

  const mood = (i: number): Mood => (now === "burns" ? (i % 3 === 1 ? "wow" : "squeeze") : grand || now === "falls" ? "cheer" : "idle");
  const hint = hold || tv ? null : now === "falls" ? (knows.catch ? null : "catch") : now === "burns" ? null : knows.light ? null : "light";
  return (
    <div ref={root} className="nye-sky cny-sky" data-tv={tv || undefined} data-calm={calm || undefined} data-now={now} onClick={tv ? undefined : onClick} onPointerMove={calm ? undefined : onMove} onPointerUp={off} onPointerLeave={off} onPointerCancel={off}>
      <canvas ref={far} aria-hidden="true" />
      <img className="cny-street" src={`${ART}/cny/street.webp`} alt="" width={2160} height={1080} draggable={false} fetchPriority="high" />
      <canvas ref={ground} className="cny-ground" aria-hidden="true" />
      <div className="nye-shore" style={{ "--n": crew.length } as CSSProperties} aria-hidden="true">
        {crew.map((p, i) => (
          <span key={p.id} style={{ "--i": i } as CSSProperties}>
            <Guest c={p.c} hat={p.h} mood={mood(i)} />
          </span>
        ))}
      </div>
      <canvas ref={air} aria-hidden="true" />
      {children}
      {!tv && !drawn && (
        // (a finger can tap anywhere; for a keyboard and a screen reader this is what lights one and what catches one)
        <button type="button" className="nye-tap cny-tap" data-quiet={!hint || undefined} onClick={() => (now === "falls" && street.current?.take()) || light()}>
          {tr(calm ? cny.open : now === "falls" ? cny.catch : cny.light)}
          {hint === "light" && !calm && <small>{tr(cny.allowed)}</small>}
        </button>
      )}
      <div className="cny-luck" role="status">
        {drawn && <Slip key={drawn.key} drawn={drawn} onClose={() => setDrawn(null)} onCard={onCard} />}
      </div>
    </div>
  );
}
