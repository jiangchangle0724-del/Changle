import { useMemo, type Ref } from "react";
import { ART } from "../lib/art";
import type { Season } from "../shared/season";
import { BOTTLE_LONG, prop, TABLE_LIP } from "../ui/props";
import { GLASS_FOOT, GLASS_MOUTH, GLASS_REACH, hatPicture } from "./truthGlass";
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

/** The turntable from above, its bulbs lit; in a feast's own colors on its nights. */
export function LaidTable({ feast }: { feast?: Season }) {
  return (
    <span className="td-laid">
      <img src={prop("table")} alt="" draggable={false} style={{ width: LIP }} />
      <img src={`${ART}/table/inlay.svg`} alt="" draggable={false} style={{ width: TOP }} />
      <img src={`${ART}/table/bulbs${feast ? `-${feast}` : ""}.svg`} alt="" draggable={false} className="td-laid-bulbs" style={{ width: TOP }} />
    </span>
  );
}

/** The bottle's picture lying on it, turned about its middle; on a feast the star on its label has the same hat as the glass one's. */
export function LaidBottle({ ref, feast }: { ref: Ref<HTMLSpanElement>; feast?: Season }) {
  const hat = useMemo(() => feast && hatPicture(feast), [feast]);
  return (
    <span ref={ref} className="td-drawn">
      <span className="td-drawn-bottle" style={{ width: LONG }}>
        <img src={prop("bottle")} alt="" draggable={false} />
        {hat && <img src={hat} alt="" draggable={false} className="td-drawn-hat" />}
      </span>
    </span>
  );
}
