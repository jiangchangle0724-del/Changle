// Things on the drawn board that keep upright while the table turns (RoundBoard turns them back as it goes).
import type { ComponentChildren } from "preact";

/** How much taller what stands on a board leaning back `lean` degrees is drawn, so it shows its own
 * height: the lean shortens everything on the board by its cosine. */
export const standOf = (lean: number) => (lean > 0.05 ? 1 / Math.cos((lean * Math.PI) / 180) : 1);
export const standTf = (k: number) => (k > 1.0005 ? ` scale(1 ${k.toFixed(4)})` : "");

/** Something that stays upright while the table turns; `stand` (its height, `standOf`): something that
 * stands up off the board (a token, a building, a sign) rather than printed on it. */
export function Up({ x, y, rot, children, extra, stand }: { x: number; y: number; rot: number; children: ComponentChildren; extra?: Record<string, string | number>; stand?: number }) {
  return (
    <g
      data-up=""
      data-x={x.toFixed(1)}
      data-y={y.toFixed(1)}
      data-stand={stand ? "" : undefined}
      transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${-rot})${stand ? standTf(stand) : ""}`}
      {...extra}
    >
      {children}
    </g>
  );
}
