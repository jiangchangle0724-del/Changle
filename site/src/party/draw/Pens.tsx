import { Redo2, Trash2, Undo2 } from "lucide-react";
import type { CSSProperties } from "react";
import { BRUSH_NAMES, BRUSHES, INK_NAMES, PLATE_LABELS } from "../../components/plateLabels";
import { fill } from "../../i18n";
import { haptic, sfx } from "../../lib/sfx";
import { INK_COLORS } from "../../shared/protocol";
import { useStore } from "../../store";
import type { Tool } from "../../components/DrawingPlate";

/**
 * The rack under the board (你画我猜): seven sticks of light and the eraser, one row, each as wide as a
 * thumb. The one in hand stands taller and burns.
 */
export function Pens({ tool, onTool, disabled }: { tool: Tool; onTool: (t: Tool) => void; disabled?: boolean }) {
  const { tr } = useStore();
  const pick = (t: Partial<Tool>) => {
    onTool({ ...tool, ...t });
    sfx.tap();
    haptic(6);
  };
  return (
    <div className="dg-pens" role="radiogroup" aria-label={tr(PLATE_LABELS.inks)}>
      {INK_COLORS.map((ink, i) => (
        <button
          key={ink}
          type="button"
          role="radio"
          aria-checked={!tool.erasing && tool.color === ink}
          aria-label={tr(INK_NAMES[i])}
          disabled={disabled}
          className="dg-pen"
          style={{ "--ink": ink } as CSSProperties}
          onClick={() => pick({ color: ink, erasing: false })}
        >
          <i aria-hidden="true" />
        </button>
      ))}
      <button type="button" role="radio" aria-checked={tool.erasing} aria-label={tr(PLATE_LABELS.eraser)} disabled={disabled} className="dg-pen is-eraser" onClick={() => pick({ erasing: true })}>
        <i aria-hidden="true" />
      </button>
    </div>
  );
}

/** Above the board, on the right: how thick (a tap goes round the three), one line back, everything off. */
export function PadTools({ tool, onTool, canUndo, empty, onUndo, onWipe }: { tool: Tool; onTool: (t: Tool) => void; canUndo: boolean; empty: boolean; onUndo: () => void; onWipe: () => void }) {
  const { tr } = useStore();
  const k = Math.max(0, BRUSHES.indexOf(tool.width));
  // (just wiped: the arrow brings it all back, so it points that way)
  const Back = empty && canUndo ? Redo2 : Undo2;
  return (
    <div className="dg-padtools">
      <button
        type="button"
        className="dg-size"
        aria-label={fill(tr(PLATE_LABELS.thicker), { n: tr(BRUSH_NAMES[k]) })}
        onClick={() => {
          onTool({ ...tool, width: BRUSHES[(k + 1) % BRUSHES.length] });
          sfx.tap();
        }}
      >
        <i style={{ "--dot": `${7 + k * 6}px`, "--ink": tool.erasing ? "var(--haze)" : tool.color } as CSSProperties} aria-hidden="true" />
      </button>
      <button type="button" className="icon-btn" aria-label={tr(PLATE_LABELS.undo)} disabled={!canUndo} onClick={onUndo}>
        <Back size={22} aria-hidden="true" />
      </button>
      <button type="button" className="icon-btn" aria-label={tr(PLATE_LABELS.clear)} disabled={empty} onClick={onWipe}>
        <Trash2 size={20} aria-hidden="true" />
      </button>
    </div>
  );
}
