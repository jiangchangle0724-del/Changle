import { useEffect, useLayoutEffect, useRef, type CSSProperties, type ReactNode, type Ref, type RefObject, type SyntheticEvent } from "react";
import { Heart } from "lucide-react";
import type { Lang } from "../i18n";
import { EASE, reduced } from "../lib/motion";
import { Pill } from "../ui";
import "./TruthDare.css";

/* ---------- sparks, when something goes right ---------- */

const BITS = Array.from({ length: 16 }, (_, i) => ({ a: i * 22.5 + ((i * 47) % 19) - 9, r: 3.2 + ((i * 31) % 7) / 3, d: ((i * 13) % 5) * 18, s: 1 + (i % 3) }));

/** A handful of light thrown out from the middle once. `warm`: after a card of 走心 they're hearts. */
export function Sparks({ className = "", warm = false }: { className?: string; warm?: boolean }) {
  return (
    <span className={`td-sparks ${className}`} data-warm={warm || undefined} aria-hidden="true">
      {BITS.map((s, i) => (
        <i key={i} style={{ "--a": `${s.a}deg`, "--r": s.r, "--d": s.d, "--s": s.s } as CSSProperties} />
      ))}
    </span>
  );
}

/* ---------- whoever is up ---------- */

/** Bring `el` in from where something like it was a moment ago (`from`), as if it had moved. */
export function carryFrom(el: HTMLElement | null | undefined, from: DOMRect | null | undefined, by: "width" | "height" = "width") {
  if (!el || !from || reduced() || typeof el.animate !== "function") return;
  const now = el.getBoundingClientRect();
  if (!now.width || !from.width) return;
  el.animate(
    [
      { transform: `translate(${from.left - now.left}px, ${from.top - now.top}px) scale(${from[by] / now[by]})`, transformOrigin: "0 0" },
      { transform: "none", transformOrigin: "0 0" },
    ],
    { duration: 420, easing: EASE.settle },
  );
}

/**
 * Whoever the bottle picked, moving as one between the places they stand: from their seat (`start`) to
 * the middle of the screen, then down to the edge of the card, and back to their seat when it's over
 * (`home` gets where they stood last). `spot` names the place, "" for nobody up.
 */
export function useCarry(spot: string, start: () => DOMRect | null | undefined, home: (from: DOMRect) => void) {
  const box = useRef<HTMLDivElement>(null);
  const was = useRef(new Map<string, DOMRect>());
  const ends = useRef({ start, home });
  ends.current = { start, home };
  useLayoutEffect(() => {
    const stood = was.current.get("face");
    if (!spot) {
      was.current.clear();
      if (stood) ends.current.home(stood);
      return;
    }
    for (const el of box.current?.querySelectorAll<HTMLElement>("[data-moves]") ?? []) {
      const key = el.dataset.moves!;
      const old = was.current.get(key) ?? (key === "face" ? ends.current.start() : null);
      was.current.set(key, el.getBoundingClientRect());
      carryFrom(el, old, "height");
    }
  }, [spot]);
  return box;
}

/** One line as large as its room lets it be: a long name gets smaller before it gets cut. */
export function useFitLine<T extends HTMLElement>(text: string) {
  const line = useRef<T>(null);
  useLayoutEffect(() => {
    const el = line.current;
    const holds = el?.parentElement;
    if (!el || !holds) return;
    let room = -1;
    const all = document.createRange();
    const fit = () => {
      if (holds.clientWidth === room) return;
      el.style.fontSize = "";
      all.selectNodeContents(el);
      // (measured to a part of a pixel: half of one too many already ends in "…")
      const over = all.getBoundingClientRect().width / Math.max(1, el.getBoundingClientRect().width);
      if (over > 1) el.style.fontSize = `${Math.max(13, Math.floor((parseFloat(getComputedStyle(el).fontSize) / over) * 10 - 0.5) / 10)}px`;
      room = holds.clientWidth;
    };
    fit();
    const sizes = new ResizeObserver(fit);
    sizes.observe(holds);
    void document.fonts?.ready.then(() => {
      room = -1;
      fit();
    });
    return () => sizes.disconnect();
  }, [text]);
  return line;
}

/** Whoever is up: large over the two cards, then small on the edge of the one turned over, their name beside them. */
export function WhoUp({ ref, place, face, name, children }: { ref: Ref<HTMLDivElement>; place: "choose" | "card"; face: ReactNode; name: string; children?: ReactNode }) {
  const line = useFitLine<HTMLSpanElement>(`${name} ${place}`);
  return (
    <div ref={ref} className="td-who" data-place={place}>
      <span className="td-who-face" data-moves="face">
        {face}
      </span>
      <span ref={line} className="td-who-name turn-name" data-moves="name">
        {name}
      </span>
      {place === "card" && <span className="td-tags">{children}</span>}
    </div>
  );
}

/** Beside the name: somebody here wrote this card. `here`: on one phone it's 你们, at a table 大家. (The narrowest phone keeps that room for the name: fewer words in English.) */
export const OwnPill = ({ lang, here = false }: { lang: Lang; here?: boolean }) => (
  <Pill tone="warning">
    {lang === "zh" ? (
      here ? "你们出的" : "大家出的"
    ) : (
      <span>
        Your <span className="td-own-far">group's card</span>
        <span className="td-own-near">own</span>
      </span>
    )}
  </Pill>
);

/** ...or the card is one of those that bring friends closer (data/truthDare.ts: `warm`). */
export const WarmPill = ({ lang }: { lang: Lang }) => (
  <span className="td-warm">
    <Pill icon={Heart}>
      {lang === "zh" ? (
        "走心"
      ) : (
        <span>
          <span className="td-own-far">From the heart</span>
          <span className="td-own-near">Warm</span>
        </span>
      )}
    </Pill>
  </span>
);

/* ---------- a keyboard ---------- */

/** the last thing anyone did here was press a key, not touch or click */
let keys = false;
if (typeof window !== "undefined") {
  window.addEventListener("keydown", () => (keys = true), true);
  window.addEventListener("pointerdown", () => (keys = false), true);
}

/**
 * Playing with a keyboard: what was pressed is gone when the next moment comes, so its main thing to
 * press takes the focus (the first of the two cards, else the last button by the thumb).
 */
export function useKeyFocus(box: RefObject<HTMLElement | null>, moment: string) {
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const at = document.activeElement;
    if (!keys || !moment || (at && at !== document.body && !box.current?.contains(at))) return;
    const id = window.setTimeout(() => {
      const root = box.current;
      const next = root?.querySelector<HTMLElement>("button.td-pick:not(:disabled), .td-hold") ?? [...(root?.querySelectorAll<HTMLElement>(".td-dock button:not(:disabled)") ?? [])].pop();
      next?.focus({ preventScroll: true });
    }, 60);
    return () => window.clearTimeout(id);
  }, [box, moment]);
}

/**
 * The second tap of a quick double tap must not press what has just come up under the thumb: 答完了
 * twice would spin the bottle for the next round. For a moment after `moment` changes, taps do
 * nothing: `guard` goes on the whole table as onClickCapture, and the bottle, which follows the finger
 * itself, asks `early`.
 */
export function useNoDoubleTap(moment: string) {
  const since = useRef(0);
  const first = useRef(true);
  useLayoutEffect(() => {
    if (first.current) first.current = false;
    else since.current = performance.now();
  }, [moment]);
  const early = () => performance.now() - since.current <= 400;
  const guard = (e: SyntheticEvent) => {
    if (!early()) return;
    e.preventDefault();
    e.stopPropagation();
  };
  return { early, guard };
}
