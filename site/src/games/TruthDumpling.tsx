import { useState, type CSSProperties } from "react";
import { art } from "../lib/art";
import { AV_COLORS } from "../lib/people";
import { CHANGED, useFeel } from "../online/table/feel";
import { FeltFace, FeltFire, FeltOff, FeltSkin, FeltTape } from "../online/table/Felt";
import { TUCKED } from "../online/table/mood";
import type { Hat } from "../shared/looks";
import type { SeatView } from "../shared/protocol";

/**
 * 骰子团子 at this table: everyone's own, in the color they have all evening (lib/people.ts), a toy like the
 * site's others (docs/ART.md) with a face that plays along. The body is a picture in one of three poses
 * (scripts/art/truth.py), without a face; every face is drawn over it, and the styles show one pose and one
 * face (TruthDare.css, by `data-face` here or on the seat round it). So the table can change them on every
 * tick of a spin, and their eyes follow the bottle, without React drawing anything again.
 *
 * idle: watching the bottle (its eyes move) · near: the bottle points at me · phew: it went past ·
 * hit: the cork got me · picked: it's me · laugh: it's not me · away: not here
 */
export type Face = "idle" | "near" | "phew" | "hit" | "picked" | "laugh" | "away";

/** The faces' lines and shapes in a box of 56 (a card kept as a picture draws them too, truthPicture.ts). */
export const FACE = {
  glad: "M14.2 36.2Q18.2 30 22.2 36.2M33.8 36.2Q37.8 30 41.8 36.2",
  ouch: "M14.8 31L21.4 34.6L14.8 38.2M41.2 31L34.6 34.6L41.2 38.2",
  shut: "M14.2 34.6Q18.2 37 22.2 34.6M33.8 34.6Q37.8 37 41.8 34.6",
  smile: "M23.6 40Q28 44 32.4 40",
  grin: "M21.8 39.4H34.2Q34.2 47 28 47T21.8 39.4Z",
  tongue: "M24.2 45.1Q28 42 31.8 45.1Q30.4 47 28 47T24.2 45.1Z",
  wobble: "M22 42.4Q24 39.9 26 42.4T30 42.4T34 42.4",
};

/** rest: arms down; wow: hands come up; up: hooray, it's somebody else */
const POSES = ["rest", "wow", "up"] as const;
type Pose = (typeof POSES)[number];
/** (without a color: the site's own, white) */
export const bodyOf = (color: string | undefined, pose: Pose) => {
  const i = color ? AV_COLORS.indexOf(color) : "m";
  return i === -1 ? undefined : `/art/v1/truth/${i}-${pose}.webp`;
};

/** What they put on in the lobby (shared/looks.ts), and the host's crown. */
export type Wear = { hat?: Hat | null; crown?: boolean; /** at a table: the mood they have put on (shared/loud.ts) */ feel?: SeatView["feel"]; /** at a table: the host keeps them quiet */ quiet?: boolean };
type Worn = Hat | "crown";
export const wornBy = (w: Wear | undefined): Worn[] => {
  const hat = w?.hat && !(w.crown && TUCKED.includes(w.hat)) ? w.hat : null;
  return [...(hat ? [hat] : []), ...(w?.crown ? (["crown"] as const) : [])];
};
/** (the lobby's own pictures: the same toy under the same light, so they fit this one too) */
export const hatArt = (name: Worn) => art("guest", `hat-${name}`);
/** How far each reaches over their own box, in their size: a name over their head goes that much higher. */
const RISE: Partial<Record<Worn, number>> = { party: 0.29, bunny: 0.23, crown: 0.22, santa: 0.21, chef: 0.19, beanie: 0.16, halo: 0.14, sprout: 0.1, ram: 0.06, horns: 0.03 };
export const capOf = (w: Wear | undefined) => Math.max(0, ...wornBy(w).map((name) => RISE[name] ?? 0));
/** The lobby's pictures round their own box, in its size: as far over it, as far left of it, and as large (.dp-hat; online/games/truthToy.css). */
export const ROUND = { up: 0.389, left: 0.212, size: 1.4286 };
/** Somebody's own 公仔 in that box: how far it reaches over theirs. `top`: where its head begins (online/table/moods.ts). */
export const toyRise = (top: number, crown = false) => Math.max(0, ROUND.up - (top - (crown ? 0.187 : 0)) * ROUND.size);

/** Pictures asked for, held so the phone keeps them at hand; and those that have come. */
const held = new Map<string, HTMLImageElement>();
const here = new Set<string>();

/** Everyone's pictures (by color, or with what they wear), before a face is needed: the bodies at rest first, they're what the table shows. */
export function bringDumplings(who: readonly (string | { color?: string; wear?: Wear })[]) {
  const bring = (src: string | undefined) => {
    if (!src || held.has(src)) return;
    const im = new Image();
    im.onload = () => here.add(src);
    im.src = src;
    held.set(src, im);
  };
  for (const pose of POSES)
    for (const one of who) {
      const { color, wear } = typeof one === "string" ? { color: one } : one;
      bring(bodyOf(color, pose));
      for (const name of wornBy(wear)) bring(hatArt(name));
    }
}

/** The body drawn, for before its picture comes. (These two are the same for everyone, and drawn once each.) */
const FLAT = (
  <svg viewBox="0 0 56 56" className="dp-flat">
    <rect x="6" y="5" width="44" height="45.5" rx="15" className="dp-skin" />
    {/* the light from above on a round shoulder, and the dark side underneath */}
    <path d="M9 22V20A12 12 0 0 1 21 8H35A12 12 0 0 1 47 20V22C40 15.5 16 15.5 9 22Z" className="dp-shine" />
    <path d="M6.6 39.5C9 46.5 14 50.5 21 50.5H35C42 50.5 47 46.5 49.4 39.5C44 46.5 36 47.5 28 47.5S12 46.5 6.6 39.5Z" className="dp-shade" />
    <circle cx="28" cy="23" r="2.7" className="dp-pip" />
    <ellipse cx="11.6" cy="40.2" rx="3.6" ry="2.3" className="dp-cheek" />
    <ellipse cx="44.4" cy="40.2" rx="3.6" ry="2.3" className="dp-cheek" />
  </svg>
);
/** Every face there is; the styles show one. */
const FACES = (
  <svg viewBox="0 0 56 56" className="dp-face">
    <g className="dp-look">
      <ellipse cx="18.2" cy="34.6" rx="3.2" ry="3.7" className="dp-ink" />
      <ellipse cx="37.8" cy="34.6" rx="3.2" ry="3.7" className="dp-ink" />
      <circle cx="17.2" cy="33.1" r="1.15" className="dp-glint" />
      <circle cx="36.8" cy="33.1" r="1.15" className="dp-glint" />
    </g>
    <g className="dp-wide">
      <circle cx="18" cy="33.2" r="6" className="dp-white" />
      <circle cx="38" cy="33.2" r="6" className="dp-white" />
      <circle cx="18.4" cy="33.6" r="2.9" className="dp-ink" />
      <circle cx="37.6" cy="33.6" r="2.9" className="dp-ink" />
      <circle cx="17.4" cy="32.4" r="1" className="dp-glint" />
      <circle cx="36.6" cy="32.4" r="1" className="dp-glint" />
    </g>
    <path d={FACE.glad} className="dp-line dp-glad" />
    <path d={FACE.ouch} className="dp-line dp-ouch" />
    <path d={FACE.shut} className="dp-line dp-shut" />

    <g className="dp-mouth">
      <path d={FACE.smile} className="dp-line dp-smile" />
      <ellipse cx="28" cy="42" rx="2.8" ry="3.4" className="dp-ink dp-oh" />
      <path d={FACE.grin} className="dp-ink dp-grin" />
      <path d={FACE.tongue} className="dp-tongue dp-grin" />
      <path d={FACE.wobble} className="dp-line dp-wobble" />
    </g>
    <g className="dp-sweat">
      <path d="M45.6 9.5Q50.4 16 47.2 18.5A2.9 2.9 0 0 1 42.8 16Q43 13 45.6 9.5Z" className="dp-drop" />
      <circle cx="45" cy="16.2" r="0.9" className="dp-glint" />
    </g>
  </svg>
);

export function Dumpling({ color, face, wear, className = "" }: { color?: string; face?: Face; wear?: Wear; className?: string }) {
  const [, again] = useState(0);
  const worn = wornBy(wear);
  const bodies = POSES.map((pose) => ({ pose, src: bodyOf(color, pose) }));
  const got = bodies.map(({ src }) => !!src && here.has(src));
  const feel = useFeel(wear?.feel);
  return (
    <span
      className={`td-doll ${className}`}
      data-face={face}
      // (behind them nobody sees their eyes: the mouth says it all)
      data-shades={worn.includes("shades") ? "" : undefined}
      // (until its picture is here, and where one never comes: the body drawn flat)
      data-body={got.every(Boolean) ? "all" : got[0] ? "rest" : undefined}
      data-felt={feel}
      aria-hidden="true"
      style={color ? ({ "--dp": color } as CSSProperties) : undefined}
    >
      {feel && <FeltFire f={feel} className="dp-hat" />}
      {FLAT}
      {bodies.map(
        ({ pose, src }, i) =>
          src && (
            <img
              key={src}
              src={src}
              className={`dp-body dp-${pose}`}
              alt=""
              draggable={false}
              decoding="sync"
              onLoad={() => {
                here.add(src);
                if (!got[i]) again((n) => n + 1);
              }}
            />
          ),
      )}
      {/* (a mood that turns their colour: over their own, in the same pose, for the arms; the body is the lobby's) */}
      {feel && CHANGED.includes(feel) && POSES.map((pose) => <img key={`${feel}-${pose}`} src={`/art/v1/truth/${feel}-${pose}.webp`} className={`dp-body dp-${pose} felt-skin`} alt="" draggable={false} decoding="async" />)}
      {feel && <FeltSkin f={feel} className="dp-hat" />}
      {FACES}
      {feel && <FeltFace f={feel} className="dp-hat" />}
      {wear?.quiet && <FeltTape className="dp-hat" />}
      {worn.map((name) => (
        <img key={name} src={hatArt(name)} className="dp-hat" data-hat={name} alt="" draggable={false} decoding="sync" />
      ))}
      {feel && <FeltOff f={feel} className="dp-hat" />}
    </span>
  );
}
