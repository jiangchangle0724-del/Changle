import type { CSSProperties } from "react";

/**
 * 骰子团子 at this table: everyone's own, in their own color, with a face that plays along (2026-12-21).
 * The same shape as the home page's (home/Mascot.tsx). Every face is drawn and the styles show one of
 * them (TruthDare.css, by `data-face` on the seat round it), so the table can change a face on every
 * tick of a spin without React drawing anything again.
 *
 * idle: watching the bottle (its eyes move) · near: the bottle points at me · phew: it went past ·
 * hit: the cork got me · picked: it's me · laugh: it's not me · away: not here
 */
export type Face = "idle" | "near" | "phew" | "hit" | "picked" | "laugh" | "away";

/** Everyone's own color, by place at the table: neighbours are never alike. */
const COLORS = ["cyan", "amber", "pink", "mint", "periwinkle", "tangerine", "aqua", "orchid", "lemon", "blue", "coral", "lime", "violet", "jade", "rose"];
export const seatColor = (i: number) => `var(--gel-${COLORS[((i % COLORS.length) + COLORS.length) % COLORS.length]})`;

export function Dumpling({ color, face, className = "" }: { color?: string; face?: Face; className?: string }) {
  return (
    <svg viewBox="0 0 56 56" className={`dumpling ${className}`} data-face={face} aria-hidden="true" style={color ? ({ "--dp": color } as CSSProperties) : undefined}>
      <g className="dp-body">
        <rect x="6" y="7" width="44" height="42" rx="15" className="dp-skin" />
        {/* the light from above on a round shoulder, and the dark side underneath */}
        <path d="M9 24V22A12 12 0 0 1 21 10H35A12 12 0 0 1 47 22V24C40 17.5 16 17.5 9 24Z" className="dp-shine" />
        <path d="M6.6 38C9 45 14 49 21 49H35C42 49 47 45 49.4 38C44 45 36 46 28 46S12 45 6.6 38Z" className="dp-shade" />
        <circle cx="28" cy="15.5" r="3" className="dp-pip" />
        <ellipse cx="13.5" cy="34.5" rx="4" ry="2.5" className="dp-cheek" />
        <ellipse cx="42.5" cy="34.5" rx="4" ry="2.5" className="dp-cheek" />

        <g className="dp-look">
          <circle cx="20" cy="28" r="3.1" className="dp-ink" />
          <circle cx="36" cy="28" r="3.1" className="dp-ink" />
          <circle cx="21" cy="26.8" r="1" className="dp-glint" />
          <circle cx="37" cy="26.8" r="1" className="dp-glint" />
        </g>
        <g className="dp-wide">
          <circle cx="19.5" cy="27" r="6.2" className="dp-white" />
          <circle cx="36.5" cy="27" r="6.2" className="dp-white" />
          <circle cx="19.5" cy="27" r="2.5" className="dp-ink" />
          <circle cx="36.5" cy="27" r="2.5" className="dp-ink" />
        </g>
        <path d="M16 29.5Q20 23.5 24 29.5M32 29.5Q36 23.5 40 29.5" className="dp-line dp-glad" />
        <path d="M16.5 24.5L23 28L16.5 31.5M39.5 24.5L33 28L39.5 31.5" className="dp-line dp-ouch" />
        <path d="M16 28.5H24M32 28.5H40" className="dp-line dp-shut" />

        <path d="M23.5 35.5Q28 39.5 32.5 35.5" className="dp-line dp-smile" />
        <ellipse cx="28" cy="38" rx="3" ry="3.8" className="dp-ink dp-oh" />
        <path d="M21 34.5H35Q35 43 28 43T21 34.5Z" className="dp-ink dp-grin" />
        <path d="M23.8 41Q28 37.6 32.2 41Q30.6 43 28 43T23.8 41Z" className="dp-tongue dp-grin" />
        <path d="M22 38Q24 35.5 26 38T30 38T34 38" className="dp-line dp-wobble" />
        <path d="M46 14Q50.5 20 47.4 22.4A2.6 2.6 0 0 1 43.6 20Q43.8 17.4 46 14Z" className="dp-sweat" />
      </g>
    </svg>
  );
}
