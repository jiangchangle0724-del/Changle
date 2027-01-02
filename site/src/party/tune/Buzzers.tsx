import { useEffect, useMemo, type CSSProperties, type ReactNode } from "react";
import { art } from "../../lib/art";
import { canTick } from "../../lib/switch";
import { Tick } from "../../lib/tick";
import { useFeel } from "../../online/table/feel";
import { fetchFaces, Guest, type Mood } from "../../online/table/Guest";
import { useStore } from "../../store";
import "../../ui/base.css";
import "./buzzers.css";
import { looksOf, type Dressed, type Look } from "./looks";

export const useLooks = (people: Dressed[]) => {
  const key = people.map((p) => `${p.id},${p.c},${p.h}`).join("|");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => looksOf(people), [key]);
};

/** Every face, and the arms of whoever's here, ahead of time: a cheer never waits for its picture. */
export function useFigures(looks: Map<string, Look>) {
  useEffect(() => {
    fetchFaces();
    for (const l of looks.values()) new Image().src = art("guest", `arm-${l.c}`);
  }, [looks]);
}

/** easy: standing about; bop: to the beat; up: hand up, it's theirs; win, lose; out: asleep till the next song */
export type BuddyMood = "easy" | "bop" | "up" | "win" | "lose" | "out";
const FACE: Record<BuddyMood, Mood> = { easy: "idle", bop: "idle", up: "wave", win: "cheer", lose: "dizzy", out: "sleep" };

/** Someone as a 骰子团子, feet at the foot of its box and as tall as it. `small`: one of many, its pictures may come a moment later. */
export function Buddy({ look, mood = "easy", i = 0, className = "", small }: { look: Look; mood?: BuddyMood; i?: number; className?: string; small?: boolean }) {
  const feel = useFeel(look.feel);
  return (
    <span className={`bd is-${mood} ${className}`} style={{ ["--tc" as string]: look.color, ["--i" as string]: i } as CSSProperties} aria-hidden="true">
      <Guest c={look.c} hat={look.hat} crown={look.crown} mood={FACE[mood]} feel={feel} hush={look.quiet} later={small} />
    </span>
  );
}

/** how many pads side by side: two people get one each side, four a corner each, and no row is left with one */
export const padCols = (n: number) => (n <= 3 ? n : n === 4 ? 2 : n <= 6 || n === 9 ? 3 : n === 10 || n > 12 ? 5 : 4);

export type Pad = { id: string; name: string; look: Look; score: number; mood: BuddyMood; plus?: number; /** not to be tapped now, awake as they are (一人一首: whoever is guessing can't guess themselves) */ off?: boolean; /** 一人一首: it was theirs */ lit?: boolean };

/**
 * One phone, everyone's buzzer (Dec 21): tap your own 团子 the moment you know the song. First touch
 * wins; no holder of the phone, no judge. The grid keeps every one of them big enough for a hand coming
 * in from across the table.
 */
export function Buzzers({ pads, onBuzz, live, beat, label, plain, children }: { pads: Pad[]; onBuzz?: (id: string, i: number) => void; /** they can be hit now */ live: boolean; /** the song's beat: seconds a beat, and how long ago one fell */ beat?: { len: number; since: number } | null; /** what a tap on them says, when that isn't the buzzer */ label?: string; /** no points on them (they're people to pick from, not buzzers) */ plain?: boolean; children?: ReactNode }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const n = pads.length;
  const cols = padCols(n);
  // a last row that isn't full stands in the middle (the grid counts in half pads)
  const over = n % cols;
  return (
    <div
      className={`bz ${live ? "is-live" : ""} ${n > 8 ? "is-crowd" : ""} ${plain ? "is-plain" : ""} n${n}`}
      style={{ ["--cols" as string]: cols, ["--rows" as string]: Math.ceil(n / cols), ["--beat" as string]: `${beat?.len ?? 0.6}s`, ["--since" as string]: `${-(beat?.since ?? 0)}s` } as CSSProperties}
      role="group"
      aria-label={label ?? (zh ? "抢答：点自己的团子" : "Buzz in: tap your own")}
    >
      {pads.map((p, i) => (
        <button
          key={p.id}
          type="button"
          className={`bz-pad is-${p.mood} ${p.off ? "is-off" : ""} ${p.lit ? "is-lit" : ""}`}
          style={{ ["--tc" as string]: p.look.color, gridColumnStart: over && i === n - over ? cols - over + 1 : undefined } as CSSProperties}
          disabled={p.mood === "out" || p.off}
          aria-disabled={!live || undefined}
          onPointerDown={(e) => {
            // on the touch, not the release: it's a race
            if (!live || p.mood === "out" || p.off) return;
            // (an iPhone's tick comes with the click that follows)
            if (!canTick()) e.preventDefault();
            onBuzz?.(p.id, i);
          }}
          onClick={(e) => {
            // a key press comes as a click with no pointer behind it
            if (e.detail === 0 && live && p.mood !== "out" && !p.off) onBuzz?.(p.id, i);
          }}
        >
          <span className="bz-in">
            <Buddy look={p.look} mood={p.mood} i={i} />
            <span className="bz-name">{p.name}</span>
          </span>
          {!plain && (
            <span className="bz-score tabular" key={p.score}>
              {p.score}
              <span className="ui-visually-hidden">{zh ? "分" : p.score === 1 ? " point" : " points"}</span>
            </span>
          )}
          {p.plus ? <span className="bz-plus tabular">+{p.plus}</span> : null}
          <Tick />
        </button>
      ))}
      {children}
    </div>
  );
}
