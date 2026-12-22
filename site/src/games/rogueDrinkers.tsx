import type { CSSProperties } from "react";
import { art } from "../lib/art";
import type { Hat } from "../shared/looks";
import { seatArt, type Mood } from "./rogueArt";
import "../styles/rogue-drinkers.css";

/**
 * On 流氓十三张's stamp, in place of the glass: whoever it landed on, drinking (components/PenaltyStamp.tsx,
 * online/Overlays.tsx, tv/moments.tsx). `hats`: what each of them wears, in a game whose people keep theirs on.
 */
export function Drinkers({ colors, mood, hats }: { colors: number[]; mood: Mood; hats?: (Hat | null | undefined)[] }) {
  const few = colors.slice(0, 7);
  return (
    <span className="rg-drinkers" data-n={few.length} aria-hidden="true">
      {few.map((c, i) => {
        const own = { "--k": i } as CSSProperties;
        const hat = hats?.[i];
        if (!hat) return <img key={`${c}-${i}`} src={seatArt(c, mood)} alt="" draggable={false} style={own} />;
        return (
          <span key={`${c}-${i}`} style={own}>
            <img src={seatArt(c, mood)} alt="" draggable={false} />
            <img src={art("guest", `hat-${hat}`)} alt="" draggable={false} />
          </span>
        );
      })}
    </span>
  );
}
