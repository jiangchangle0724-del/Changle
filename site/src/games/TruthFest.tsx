import { Flower2, PartyPopper, TreePine, type LucideIcon } from "lucide-react";
import { useState, type CSSProperties } from "react";
import type { Lang, T } from "../i18n";
import { nyeNow } from "../router";
import { seasonOf, type Season } from "../shared/season";
import { Pill } from "../ui";
import "./truthFest.css";

/*
 * Truth or dare on Christmas, New Year's and Lunar New Year (shared/season.ts): the cards that come up
 * only then (data/truthFestive.ts) say so and have a string of lights, stars or lanterns along the
 * top, the bulbs round the table change color, the bottle's label puts a hat on (truthGlass.ts) and
 * something falls or rises in the room. By the date alone: there is nothing to switch on.
 */

/** The feast it is on this phone (with the site running on a computer, `?now=` says another day). */
export const tonight = () => seasonOf(nyeNow().getTime());
/** ...as it was when this came on the screen: the table doesn't change its lights in the middle of a round. */
export const useFeast = () => useState(tonight)[0];

const FEASTS: Record<Season, { name: T; among: T; icon: LucideIcon; tone: "success" | "warning"; hues: readonly [string, string, string]; hangs: string }> = {
  xmas: {
    name: { zh: "圣诞限定", en: "Christmas" },
    among: { zh: "混了圣诞题", en: "Christmas cards in" },
    icon: TreePine,
    tone: "success",
    hues: ["#ff4a3d", "#ffe3a3", "#35d07a"],
    // a bulb in its socket
    hangs: "M-1.7 0h3.4v2.6h-3.4zM0 2.4c3 0 4.3 2.4 4.3 4.6 0 2.9-2.6 5.8-4.3 7.4-1.7-1.6-4.3-4.5-4.3-7.4 0-2.2 1.3-4.6 4.3-4.6z",
  },
  nye: {
    name: { zh: "跨年限定", en: "New Year" },
    among: { zh: "混了跨年题", en: "New Year cards in" },
    icon: PartyPopper,
    tone: "warning",
    hues: ["#ffc64a", "#fff3d6", "#b9ccff"],
    // a star
    hangs: "M0 1.6l1.9 4.2 4.6.5-3.4 3.1 1 4.5L0 11.6l-4.1 2.3 1-4.5-3.4-3.1 4.6-.5z",
  },
  cny: {
    name: { zh: "过年限定", en: "Lunar New Year" },
    among: { zh: "混了过年题", en: "Lunar New Year cards in" },
    icon: Flower2,
    tone: "warning",
    hues: ["#ff3b30", "#ffc247", "#ff6a3d"],
    // a lantern with its tassel
    hangs: "M-2 1h4v1.5h-4zM0 2.2c3.6 0 5.4 1.9 5.4 4.1S3.6 10.4 0 10.4-5.4 8.5-5.4 6.3-3.6 2.2 0 2.2zM-2 10h4v1.5h-4zM-.45 11.3h.9v4h-.9z",
  },
};
const inHues = (season: Season) => ({ "--fest-0": FEASTS[season].hues[0], "--fest-1": FEASTS[season].hues[1] }) as CSSProperties;

/** What the line above the button says is in the deck tonight. */
export const amongThem = (season: Season | undefined, lang: Lang) => season && FEASTS[season].among[lang];

/** On a card that only comes up tonight. */
export function FeastPill({ season, lang }: { season: Season; lang: Lang }) {
  const { name, icon, tone } = FEASTS[season];
  return (
    <Pill icon={icon} tone={tone}>
      {name[lang]}
    </Pill>
  );
}

/** The string: `spans` loops of wire this wide, hooked up at both ends, three things hanging from each. */
const SPAN = 86;
const SAG = 13;
const DEEP = 34;
function string(season: Season, spans: number) {
  const { hues, hangs } = FEASTS[season];
  return {
    wide: spans * SPAN,
    wire: Array.from({ length: spans }, (_, i) => `Q${(i + 0.5) * SPAN} ${4 + SAG * 2} ${(i + 1) * SPAN} 4`).reduce((d, q) => d + q, "M0 4"),
    hangs,
    hung: Array.from({ length: spans * 3 }, (_, i) => {
      const t = [0.2, 0.5, 0.8][i % 3];
      return { x: (Math.floor(i / 3) + t) * SPAN, y: 4 + SAG * 4 * t * (1 - t), hue: hues[i % 3] };
    }),
  };
}

/** Along the top of a feast's card: lights, stars or lanterns. As large on every card; a wider one shows more of it. */
export function Garland({ season }: { season: Season }) {
  const { wide, wire, hangs, hung } = string(season, 8);
  return (
    <span className="td-garland" aria-hidden="true">
      <svg width={wide} height={DEEP} viewBox={`0 0 ${wide} ${DEEP}`}>
        <path className="td-garland-wire" d={wire} />
        {hung.map((h, i) => (
          <path key={i} className="td-garland-one" d={hangs} fill={h.hue} transform={`translate(${h.x.toFixed(1)} ${h.y.toFixed(1)})`} />
        ))}
      </svg>
    </span>
  );
}

/** ...and painted, on the picture of a card (truthPicture.ts): over a card from (x, y), this wide, inside whatever is clipped. */
export function paintGarland(c: CanvasRenderingContext2D, season: Season, x: number, y: number, w: number, scale: number, ink: string) {
  const spans = 2 * Math.ceil(w / scale / SPAN / 2);
  const { wide, wire, hangs, hung } = string(season, spans);
  c.save();
  c.translate(x + (w - wide * scale) / 2, y);
  c.scale(scale, scale);
  c.lineJoin = "round";
  c.strokeStyle = ink;
  c.lineWidth = 1.4;
  c.stroke(new Path2D(wire));
  c.lineWidth = 1;
  const one = new Path2D(hangs);
  for (const h of hung) {
    c.save();
    c.translate(h.x, h.y);
    c.fillStyle = h.hue;
    c.fill(one);
    c.stroke(one);
    c.restore();
  }
  c.restore();
}

/** What's in the air, by where across the room, how big, how long it takes, how far on it already is and how far it swings: fixed, so every picture of it is the same. */
const AIR = Array.from({ length: 16 }, (_, i) => {
  const near = i % 5 === 0;
  const long = near ? 9 + (i % 3) : 13 + ((i * 7) % 8);
  return {
    // (spread by the golden angle, so no two go as a pair)
    "--x": `${(((i + 0.5) * 0.618034) % 1) * 100}%`,
    "--size": near ? 9 + (i % 3) * 2 : 3.5 + (i % 4),
    "--faint": near ? 0.35 : 0.55 + (i % 4) / 10,
    "--long": `${long}s`,
    "--from": `${(-long * ((i * 0.381966) % 1)).toFixed(1)}s`,
    "--sway": `${i % 2 ? "" : "-"}${10 + ((i * 3) % 5) * 4}px`,
    "--swing": `${2.8 + (i % 4) * 0.8}s`,
  } as CSSProperties;
});

/** In the room behind the table: snow, bubbles from a glass, red and gold paper. The browser moves it by itself, and it rests while the bottle turns. */
export function FeastAir({ season }: { season: Season }) {
  return (
    <div className="truth-room-air" data-feast={season} style={inHues(season)}>
      {AIR.map((style, i) => (
        <i key={i} style={style}>
          <b />
        </i>
      ))}
    </div>
  );
}
