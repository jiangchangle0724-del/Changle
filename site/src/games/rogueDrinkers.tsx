import type { CSSProperties } from "react";
import { art } from "../lib/art";
import type { Hat } from "../shared/looks";
import { seatArt, type Mood } from "./rogueArt";
import "../styles/rogue-drinkers.css";

/**
 * On 流氓十三张's stamp, in place of the glass: whoever it landed on, drinking (components/PenaltyStamp.tsx,
 * online/Overlays.tsx). `hats`: what each of them wears, in a game whose people keep theirs on. `from`: which of
 * them this starts with, where each stands over their own name (tv/penalty.tsx), so that they still gulp in turn.
 */
export function Drinkers({ colors, mood, hats, from = 0 }: { colors: number[]; mood: Mood; hats?: (Hat | null | undefined)[]; from?: number }) {
  const few = colors.slice(0, 7);
  return (
    <span className="rg-drinkers" data-n={few.length} aria-hidden="true">
      {few.map((c, i) => {
        const own = { "--k": from + i } as CSSProperties;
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
