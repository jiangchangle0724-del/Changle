import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { Heat } from "../data/truthDare";
import { reduced } from "../lib/motion";
import { haptic } from "../lib/sfx";
import { truthSfx } from "./truthSound";

type Kind = "truth" | "dare" | "secret";

/** the sparks thrown off when a card comes into sight: angle (degrees), reach, delay, size */
const SPARKS = Array.from({ length: 14 }, (_, i) => ({
  a: i * (360 / 14) + ((i * 47) % 19) - 9,
  r: 5 + ((i * 31) % 7) / 2,
  d: ((i * 13) % 5) * 24,
  s: 1 + (i % 3),
}));

/**
 * The card's moment, round the lid (Cloche) on both screens: when the lid comes off, light bursts
 * from behind the card and sparks fly in the game's light, with a sting for the kind of card. At 特辣
 * the card jolts, its edge burns red and the heart goes. Reduced motion keeps the light and the sound.
 */
export function TruthReveal({ open, kind, heat, children }: { open: boolean; kind: Kind; heat: Heat; children: ReactNode }) {
  const [burst, setBurst] = useState(0);
  const [lit, setLit] = useState(false);
  const card = useRef<HTMLDivElement>(null);
  const was = useRef(open);
  useEffect(() => {
    const opened = open && !was.current;
    was.current = open;
    if (!opened) return;
    setBurst((n) => n + 1);
    setLit(true);
    // the light and the sparks leave the page once they've burned out
    const out = window.setTimeout(() => setLit(false), 1700);
    haptic(heat === 3 ? [30, 60, 30, 60, 30] : 14);
    // the sting lands as the card comes out from under the lid
    const id = window.setTimeout(() => truthSfx.revealed(kind, heat), reduced() ? 0 : 260);
    if (heat === 3 && !reduced())
      card.current?.animate(
        [
          { transform: "none" },
          { transform: "translateX(-6px) rotate(-0.6deg)" },
          { transform: "translateX(5px) rotate(0.5deg)" },
          { transform: "translateX(-3px)" },
          { transform: "none" },
        ],
        { duration: 380, delay: 300, easing: "ease-out" },
      );
    return () => {
      window.clearTimeout(id);
      window.clearTimeout(out);
    };
  }, [open, kind, heat]);

  return (
    <div className="truth-reveal" data-kind={kind} data-heat={heat} data-open={open ? "" : undefined}>
      {/* the light behind the card, the card, and the sparks flying off it */}
      {lit && <div key={`light-${burst}`} className="truth-burst" aria-hidden="true" />}
      <div className="truth-reveal-card" ref={card}>
        {children}
      </div>
      {lit && (
        <div key={`sparks-${burst}`} className="truth-sparks" aria-hidden="true">
          {SPARKS.map((s, i) => (
            <i key={i} style={{ "--a": `${s.a}deg`, "--r": s.r, "--d": s.d, "--s": s.s } as CSSProperties} />
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * 听天由命: the choice flickering between truth and dare before it lands on `kind`, slower and
 * slower, with a click each time (`loud`). Reduced motion lands at once.
 */
export function useFateFlicker(kind: Kind, spin: boolean, loud = true): { shown: Kind; rolling: boolean } {
  const [shown, setShown] = useState<Kind>(kind);
  const [rolling, setRolling] = useState(false);
  const sounds = useRef(loud);
  sounds.current = loud;
  useEffect(() => {
    if (!spin || kind === "secret" || reduced()) {
      setShown(kind);
      setRolling(false);
      return;
    }
    // land on `kind` after an even number of flips
    const gaps = [70, 80, 90, 100, 115, 130, 150, 175, 205, 240];
    let at = 0;
    const timers: number[] = [];
    setRolling(true);
    gaps.forEach((gap, step) => {
      at += gap;
      timers.push(
        window.setTimeout(() => {
          const last = step === gaps.length - 1;
          setShown(last ? kind : (step % 2 === 0) === (kind === "truth") ? "dare" : "truth");
          if (sounds.current) truthSfx.fate(step);
          if (last) setRolling(false);
        }, at),
      );
    });
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [kind, spin]);
  return { shown: rolling ? shown : kind, rolling };
}

/** The card's kind, flickering first when it was left to chance (useFateFlicker). */
export function FateTag({ kind, spin, name }: { kind: Kind; spin: boolean; name: (k: Kind) => string }) {
  const { shown, rolling } = useFateFlicker(kind, spin);
  return <span className={`kind-tag ${shown}${rolling ? " is-rolling" : spin ? " is-fated" : ""}`}>{name(shown)}</span>;
}
