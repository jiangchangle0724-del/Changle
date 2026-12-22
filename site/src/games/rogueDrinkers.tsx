import type { CSSProperties } from "react";
import { seatArt, type Mood } from "./rogueArt";
import "../styles/rogue-drinkers.css";

/** On 流氓十三张's stamp, in place of the glass: whoever it landed on, drinking (components/PenaltyStamp.tsx, online/Overlays.tsx, tv/moments.tsx). */
export function Drinkers({ colors, mood }: { colors: number[]; mood: Mood }) {
  const few = colors.slice(0, 7);
  return (
    <span className="rg-drinkers" data-n={few.length} aria-hidden="true">
      {few.map((c, i) => (
        <img key={`${c}-${i}`} src={seatArt(c, mood)} alt="" draggable={false} style={{ "--k": i } as CSSProperties} />
      ))}
    </span>
  );
}
