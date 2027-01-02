import { useEffect, useMemo, useState, type Ref } from "react";
import type { Look } from "../data/truthDare";
import { ART } from "../lib/art";
import type { Season } from "../shared/season";
import { prop, TABLE_LIP } from "../ui/props";
import { drawLabel, GLASS_REACH } from "./truthGlass";
import "./TruthDare.css";

/*
 * The site's own turntable and this game's bottle as pictures (ui/props.ts, docs/ART.md). The table lies here from
 * the first moment, while the glass bottle (truthGlass.ts) gets ready; a phone that can't draw glass, or not fast
 * enough, plays with the same bottle photographed.
 */

/** so many table radii, as wide as this in the glass's box */
const wide = (radii: number) => `${((radii / (2 * GLASS_REACH)) * 100).toFixed(3)}%`;
const LIP = wide(2 / TABLE_LIP);
/** the inlay and the bulbs are drawn to the lacquer's edge, just inside the lip */
const TOP = wide((2 * 1.42) / 1.475);

/** The turntable from above, its bulbs lit; in a feast's own colors on its nights. */
export function LaidTable({ feast }: { feast?: Season }) {
  return (
    <span className="td-laid">
      <span className="td-laid-glow" />
      <img src={prop("table")} alt="" draggable={false} style={{ width: LIP }} />
      <img src={`${ART}/table/inlay.svg`} alt="" draggable={false} style={{ width: TOP }} />
      <img src={`${ART}/table/bulbs${feast ? `-${feast}` : ""}.svg`} alt="" draggable={false} className="td-laid-bulbs" style={{ width: TOP }} />
    </span>
  );
}

/** The glass bottle lying still, its label blank (scripts/art/truth_bottle.py). */
export const bottlePicture = (heat: Look) => `${ART}/truth/bottle-${heat === "heart" ? 1 : heat}.webp`;
const token = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name);

/** The bottle's picture lying on it, turned about the table's middle, with tonight's label on. */
export function LaidBottle({ ref, heat, dry, feast }: { ref: Ref<HTMLSpanElement>; heat: Look; dry: boolean; feast?: Season }) {
  // (the proof is set in the site's own type, which may come later than the bottle)
  const [type, setType] = useState(false);
  useEffect(() => {
    let here = true;
    void document.fonts?.ready.then(() => here && setType(true));
    return () => void (here = false);
  }, []);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const label = useMemo(() => drawLabel({ heat, dry, color: token, feast }).toDataURL(), [heat, dry, feast, type]);
  return (
    <span ref={ref} className="td-drawn">
      <span className="td-drawn-bottle">
        <img src={bottlePicture(heat)} alt="" draggable={false} />
        <span className="td-drawn-label">
          <img src={label} alt="" draggable={false} />
        </span>
      </span>
    </span>
  );
}
