import { useId, useMemo } from "react";
import "./TruthDare.css";

/*
 * The bottle as it was drawn before the glass one (truthGlass.ts), in a 360 x 360 box with the plate
 * in the middle: what the table shows where a browser has no WebGL (TruthTable.tsx's DrawnBottle).
 */

/** the bottle's glass, shoulder to punt: a green bottle under the room's light (an illustration's colors) */
const GLASS = ["#0b5a3f", "#1d9e72", "#5df0bb", "#22b884", "#0a4c35"];
const WINE = ["#0a3d2b", "#062a1e"];
/** the bottle's outline, neck up when it points at the first seat */
const OUTLINE = "M 164 236 L 164 152 C 164 134 170 130 174 118 L 174 98 L 186 98 L 186 118 C 190 130 196 134 196 152 L 196 236 Q 180 246 164 236 Z";

export type BottleIds = { glass: string; wine: string; clip: string };

/** ids for one bottle's gradients (several bottles can share a page) */
export function useBottleIds(): BottleIds {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  return useMemo(() => ({ glass: `tbg${uid}`, wine: `tbw${uid}`, clip: `tbc${uid}` }), [uid]);
}

/** The glass's and the wine's gradients. */
export function BottleDefs({ id }: { id: BottleIds }) {
  return (
    <defs>
      <linearGradient id={id.glass} x1="0" y1="0" x2="1" y2="0">
        {GLASS.map((c, i) => (
          <stop key={i} offset={`${[0, 30, 46, 62, 100][i]}%`} stopColor={c} />
        ))}
      </linearGradient>
      <linearGradient id={id.wine} x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stopColor={WINE[1]} stopOpacity={0.85} />
        <stop offset="50%" stopColor={WINE[0]} stopOpacity={0.55} />
        <stop offset="100%" stopColor={WINE[1]} stopOpacity={0.85} />
      </linearGradient>
      <clipPath id={id.clip}>
        <path d={OUTLINE} />
      </clipPath>
    </defs>
  );
}

/** The bottle itself: body, wine, cap (gone once it has landed on someone), label and the light on the glass. */
export function BottleGlass({ id, landed }: { id: BottleIds; landed: boolean }) {
  return (
    <g>
      <path d={OUTLINE} fill={`url(#${id.glass})`} />
      <g clipPath={`url(#${id.clip})`}>
        <rect x={158} y={190} width={44} height={60} fill={`url(#${id.wine})`} />
      </g>
      <path d="M 164 236 Q 180 246 196 236" fill="none" stroke="rgba(0,0,0,0.3)" strokeWidth={2} />
      {!landed && <rect x={171} y={86} width={18} height={14} rx={3} fill="var(--moon)" />}
      {!landed && <rect x={171} y={95} width={18} height={2.5} fill="var(--gel)" />}
      <rect x={169} y={100} width={22} height={3} fill="rgba(0,0,0,0.25)" />
      <rect x={168} y={162} width={24} height={40} rx={3} fill="var(--moon)" opacity={0.95} />
      <rect x={172} y={171} width={16} height={2} fill="var(--night)" opacity={0.7} />
      <rect x={174} y={179} width={12} height={2.4} fill="var(--gel)" />
      <rect x={172} y={187} width={16} height={2} fill="var(--night)" opacity={0.7} />
      <rect x={169} y={140} width={3.5} height={92} rx={1.75} fill="rgba(255,255,255,0.38)" />
      <rect x={176.5} y={100} width={2} height={24} rx={1} fill="rgba(255,255,255,0.32)" />
      <rect x={191} y={150} width={2} height={78} rx={1} fill="rgba(255,255,255,0.12)" />
      <circle cx={170.5} cy={146} r={1.8} fill="rgba(255,255,255,0.7)" />
    </g>
  );
}
