// The round table as one piece of SVG text, for what isn't a page: the pictures people share
// (../picture.ts) and the link previews (scripts/og.mjs). The same table as ui/Table.tsx draws,
// around 0,0 at the size seats.ts gives it, without its letters: whoever draws it writes those.
import type { Activity } from "../../engine/activity";
import { MOUTH, toneOf } from "../people";
import { HEAD_R, SUSAN_R, seatPlan, TABLE_R } from "../seats";
import { dishArt, PLATE, SIDES, WOOD } from "./dishes";

export type Sitter = { tone: number; at: "yes" | "maybe" | "no" | "waiting" };

const SHOULDERS = "M-35 8C-37-8-22-17 0-17S37-8 35 8C33 17 20 20 0 20S-33 17-35 8z";

/**
 * `dish`: what stands in the middle; null leaves the turntable bare, for a code to be laid on it.
 * `page`: the color round the table (the heads are ringed with it). `susan`: the turntable's edge.
 * `plus`: the free places say "you could sit here".
 */
export function tableArt({ sitters, mine = false, dish, page, susan = SUSAN_R, plus = false }: { sitters: readonly Sitter[]; mine?: boolean; dish: Activity | null; page: string; susan?: number; plus?: boolean }): string {
  const plan = seatPlan(sitters.length, mine);
  const s = plan.scale;
  const seats = sitters.map((sitter, i) => ({ ...sitter, seat: plan.seats[i], sits: sitter.at === "yes" || sitter.at === "maybe", tone: toneOf(sitter.tone) }));
  const out: string[] = [
    `<defs><pattern id="try" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="7" fill="${page}"/><rect width="3.6" height="7" fill="${WOOD.shade}" opacity="0.55"/></pattern></defs>`,
  ];
  for (const seat of plan.stools)
    out.push(
      plus
        ? `<circle cx="${seat.x}" cy="${seat.y}" r="19" fill="#fff" stroke="${WOOD.top}" stroke-width="2.6" stroke-dasharray="5 4.950"/><path d="M${seat.x - 6} ${seat.y}h12M${seat.x} ${seat.y - 6}v12" stroke="${WOOD.shade}" stroke-width="3" stroke-linecap="round"/>`
        : `<circle cx="${seat.x}" cy="${seat.y}" r="14" fill="${WOOD.susan}"/>`,
    );
  for (const { seat, sits, at, tone } of seats) if (sits) out.push(`<path d="${SHOULDERS}" transform="translate(${seat.x * 0.982} ${seat.y * 0.982}) rotate(${seat.turn}) scale(${s})" fill="${at === "maybe" ? "url(#try)" : tone.body}"/>`);
  // the shade under the table: a few rings, softer outwards (a blur filter isn't drawn everywhere)
  for (let i = 0; i < 7; i++) out.push(`<circle cy="${7 + i * 0.6}" r="${TABLE_R + 7 - i}" fill="${WOOD.shade}" opacity="0.045"/>`);
  out.push(`<circle r="${TABLE_R}" fill="${WOOD.top}"/><circle r="${TABLE_R - 5}" fill="none" stroke="${WOOD.edge}" stroke-width="3"/>`);
  for (const { seat, sits } of seats)
    if (sits)
      out.push(
        `<g transform="translate(${seat.plateX} ${seat.plateY}) rotate(${seat.turn}) scale(${s})"><circle r="14" cy="1.8" fill="${WOOD.shade}" opacity="0.35"/><circle r="14" fill="#fff"/><circle r="9.500" fill="none" stroke="#f3e8d8" stroke-width="2"/><path d="M19 -9v19M22.600 -9v19" stroke="#0e0c22" stroke-width="2" stroke-linecap="round"/></g>`,
      );
  out.push(`<circle cy="3" r="${susan}" fill="${WOOD.shade}" opacity="0.3"/><circle r="${susan}" fill="${WOOD.susan}"/><circle r="${susan - 4}" fill="none" stroke="${WOOD.lip}" stroke-width="2"/>`);
  if (dish !== null) {
    const coming = seats.filter((x) => x.sits).length;
    SIDES.forEach((art, i) => {
      const angle = ((i * 135 - 67.5) * Math.PI) / 180;
      if (i < coming) out.push(`<g transform="translate(${(51 * Math.cos(angle)).toFixed(1)} ${(51 * Math.sin(angle)).toFixed(1)})">${art}</g>`);
    });
    out.push(`<g transform="translate(-37 -37) scale(0.771)"><circle cx="48" cy="51" r="47" fill="${WOOD.shade}" opacity="0.25"/>${PLATE}${dishArt(dish)}</g>`);
  }
  for (const { seat, sits, tone } of seats)
    out.push(
      sits
        ? `<circle cx="${seat.x}" cy="${seat.y}" r="${HEAD_R * s}" fill="${tone.head}" stroke="${page}" stroke-width="3"/>`
        : `<circle cx="${seat.awayX}" cy="${seat.awayY}" r="${(HEAD_R - 2) * s}" fill="none" stroke="#b9ae9b" stroke-width="2.500" stroke-dasharray="4.500 5.500" stroke-linecap="round"/>`,
    );
  return out.join("");
}

/** The face of someone at a place of it: MOUTH's, with its eyes. */
export const faceArt = ({ x, y }: { x: number; y: number }, at: "yes" | "maybe", scale: number): string =>
  `<g transform="translate(${x} ${y}) scale(${scale})" fill="#0e0c22"><circle cx="-6" cy="-2.500" r="2.300"/><circle cx="6" cy="-2.500" r="2.300"/><path d="${MOUTH[at]}" fill="none" stroke="#0e0c22" stroke-width="2.400" stroke-linecap="round"/></g>`;

/** A whole SVG file of some art, `w` by `h`, looking at that box of it. */
export const svgFile = (art: string, w: number, h: number, box: readonly [number, number, number, number]): string => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${box.join(" ")}">${art}</svg>`;
