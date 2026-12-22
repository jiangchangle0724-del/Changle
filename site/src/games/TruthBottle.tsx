import type { Ref } from "react";
import { ART } from "../lib/art";
import { BOTTLE_LONG, prop, TABLE_LIP } from "../ui/props";
import { GLASS_FOOT, GLASS_MOUTH, GLASS_REACH } from "./truthGlass";
import "./TruthDare.css";

/*
 * The site's own turntable and bottle as pictures (ui/props.ts, docs/ART.md): the same table as on the
 * home page. The table lies here from the first moment, while the glass bottle (truthGlass.ts) gets
 * ready; a phone that can't draw glass plays with the picture of the bottle.
 */

/** so many table radii, as wide as this in the glass's box */
const wide = (radii: number) => `${((radii / (2 * GLASS_REACH)) * 100).toFixed(3)}%`;
const LIP = wide(2 / TABLE_LIP);
/** the inlay and the bulbs are drawn to the lacquer's edge, just inside the lip */
const TOP = wide((2 * 1.42) / 1.475);
const LONG = wide((GLASS_MOUTH - GLASS_FOOT) / BOTTLE_LONG);

/** The turntable from above. `bulbs`: lit by the picture, when nothing else lights them. */
export function LaidTable() {
  return (
    <span className="td-laid">
      <img src={prop("table")} alt="" draggable={false} style={{ width: LIP }} />
      <img src={`${ART}/table/inlay.svg`} alt="" draggable={false} style={{ width: TOP }} />
      <img src={`${ART}/table/bulbs.svg`} alt="" draggable={false} className="td-laid-bulbs" style={{ width: TOP }} />
    </span>
  );
}

/** The bottle's picture lying on it, turned about its middle. */
export function LaidBottle({ ref }: { ref: Ref<HTMLSpanElement> }) {
  return (
    <span ref={ref} className="td-drawn">
      <img src={prop("bottle")} alt="" draggable={false} style={{ width: LONG }} />
    </span>
  );
}
