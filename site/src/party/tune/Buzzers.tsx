import { useMemo, type CSSProperties, type ReactNode } from "react";
import { AV_COLORS, colorFor } from "../../account/Avatar";
import { DumplingArt } from "../dj/crowd/Dumpling";
import { isXmas, propsOf, type Prop } from "../dj/crowd/moves";
import { colorOf } from "../dj/crowd/who";
import type { SeatView } from "../../shared/protocol";
import { useStore } from "../../store";
import "../../ui/base.css";
import "./buzzers.css";

/** How someone looks on this phone: a colour nobody else has, and something of their own on their head. */
export type Look = { color: string; prop: Prop };
/** the site's gels, in an order that keeps the first few as far apart as they go */
const COLORS = ["#ff5fa2", "#31b9ff", "#ffb82e", "#4be38f", "#b072ff", "#ff6b5e", "#b6e83a", "#2ed3d9", "#e765f0", "#ff8c42", "#8c86ff", "#f5df3b", "#5b9bff", "#22d3a6", "#ff9cc5"];

export function looksOf(ids: string[]): Map<string, Look> {
  const props = propsOf(ids, undefined, isXmas(new Date()));
  return new Map(ids.map((id, i) => [id, { color: COLORS[i % COLORS.length], prop: props.get(id) ?? "sprout" }]));
}
/**
 * A table's seats with no two the same colour (until there are more people than colours): whoever sat
 * down first keeps their face's own, the next gets one well away from it. In a race the colour is who
 * you are, on every phone and on the big screen (its 3D floor takes these seats as they come).
 */
export function apart(seats: SeatView[]): SeatView[] {
  const used = new Set<number>();
  return seats.map((s) => {
    const own = (s.uid ? (s.ac ?? 0) : colorFor(s.id)) % AV_COLORS.length;
    let c = own;
    for (let i = 0; used.has(c) && i < AV_COLORS.length; i++) c = (c + 4) % AV_COLORS.length;
    used.add(c);
    return c === own ? s : { ...s, uid: s.uid || "guest", ac: c };
  });
}
/** A table's seats, as they look at the DJ booth and on the big screen: their face's own colour. */
export function looksOfSeats(seats: SeatView[], host: string | undefined): Map<string, Look> {
  const props = propsOf(
    seats.map((s) => s.id),
    host,
    isXmas(new Date()),
  );
  return new Map(apart(seats).map((s) => [s.id, { color: colorOf(s), prop: props.get(s.id) ?? "sprout" }]));
}
export const useLooks = (people: { id: string }[]) => {
  const key = people.map((p) => p.id).join("|");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => looksOf(people.map((p) => p.id)), [key]);
};

/** easy: standing about; bop: to the beat; up: hand up, it's theirs; win, lose; out: asleep till the next song */
export type BuddyMood = "easy" | "bop" | "up" | "win" | "lose" | "out";

/** Someone as a 骰子团子, as big as its box. */
export function Buddy({ look, mood = "easy", i = 0, className = "" }: { look: Look; mood?: BuddyMood; i?: number; className?: string }) {
  return (
    <span className={`bd is-${mood} ${className}`} style={{ ["--tc" as string]: look.color, ["--i" as string]: i } as CSSProperties} aria-hidden="true">
      <DumplingArt prop={look.prop} awake={mood !== "out"} />
    </span>
  );
}

/** how many pads side by side: two people get one each side, four a corner each */
export const padCols = (n: number) => (n <= 3 ? n : n === 4 ? 2 : n <= 6 ? 3 : n <= 12 ? 4 : 5);

export type Pad = { id: string; name: string; look: Look; score: number; mood: BuddyMood; plus?: number };

/**
 * One phone, everyone's buzzer (Dec 21): tap your own 团子 the moment you know the song. First touch
 * wins; no holder of the phone, no judge. The grid keeps every one of them big enough for a hand coming
 * in from across the table.
 */
export function Buzzers({ pads, onBuzz, live, beat, children }: { pads: Pad[]; onBuzz?: (id: string, i: number) => void; /** they can be hit now */ live: boolean; /** the song's beat: seconds a beat, and how long ago one fell */ beat?: { len: number; since: number } | null; children?: ReactNode }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const n = pads.length;
  const cols = padCols(n);
  return (
    <div
      className={`bz ${live ? "is-live" : ""} n${n}`}
      style={{ ["--cols" as string]: cols, ["--rows" as string]: Math.ceil(n / cols), ["--beat" as string]: `${beat?.len ?? 0.6}s`, ["--since" as string]: `${-(beat?.since ?? 0)}s` } as CSSProperties}
      role="group"
      aria-label={zh ? "抢答：点自己的团子" : "Buzz in: tap your own"}
    >
      {pads.map((p, i) => (
        <button
          key={p.id}
          type="button"
          className={`bz-pad is-${p.mood}`}
          style={{ ["--tc" as string]: p.look.color } as CSSProperties}
          disabled={p.mood === "out"}
          aria-disabled={!live || undefined}
          onPointerDown={(e) => {
            // on the touch, not the release: it's a race
            if (!live || p.mood === "out") return;
            e.preventDefault();
            onBuzz?.(p.id, i);
          }}
          onClick={(e) => {
            // a key press comes as a click with no pointer behind it
            if (e.detail === 0 && live && p.mood !== "out") onBuzz?.(p.id, i);
          }}
        >
          <span className="bz-in">
            <Buddy look={p.look} mood={p.mood} i={i} />
            <span className="bz-name">{p.name}</span>
          </span>
          <span className="bz-score tabular" key={p.score}>
            {p.score}
            <span className="ui-visually-hidden">{zh ? "分" : p.score === 1 ? " point" : " points"}</span>
          </span>
          {p.plus ? <span className="bz-plus tabular">+{p.plus}</span> : null}
        </button>
      ))}
      {children}
    </div>
  );
}
