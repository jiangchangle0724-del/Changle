import { Delete, Keyboard } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { haptic, sfx } from "../../lib/sfx";
import { useStore } from "../../store";
import { wide } from "./Word";

/**
 * Guessing without typing (你画我猜 online, from halfway through a round): pieces of the answer among
 * pieces of other words. Tapped in order they fill the blanks above the board; the last one sends the
 * guess. A wrong one shakes and clears. `picked` is the places tapped so far, kept by the screen so the
 * blanks can show them.
 */
export function Tiles({
  pieces,
  size,
  picked,
  onPicked,
  onGuess,
  onType,
}: {
  pieces: string[];
  size: number;
  picked: number[];
  onPicked: (p: number[]) => void;
  onGuess: (text: string) => void;
  onType: () => void;
}) {
  const { lang } = useStore();
  const zh = lang === "zh";
  // the last piece has gone in: the guess is on its way, and for a breath nothing can be tapped
  const [sent, setSent] = useState(false);
  useEffect(() => {
    if (!sent) return;
    const t = window.setTimeout(() => {
      setSent(false);
      onPicked([]);
    }, 620);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sent]);
  const row = useMemo(() => Math.ceil((pieces.length + 2) / 2), [pieces.length]);
  return (
    <div className="dg-tiles" style={{ "--row": row } as React.CSSProperties} role="group" aria-label={zh ? "点字猜" : "Tap to guess"}>
      {pieces.map((p, i) => {
        const used = picked.includes(i);
        return (
          <button
            key={i}
            type="button"
            className="dg-tile"
            style={{ "--w": wide(p).toFixed(2) } as React.CSSProperties}
            disabled={used || sent}
            onClick={() => {
              const next = [...picked, i];
              onPicked(next);
              haptic(6);
              if (next.length < size) {
                sfx.pluck(next.length + 2, 0.6);
                return;
              }
              setSent(true);
              onGuess(next.map((k) => pieces[k]).join(""));
            }}
          >
            {p}
          </button>
        );
      })}
      <button type="button" className="dg-tile is-key" disabled={!picked.length || sent} aria-label={zh ? "退一个" : "Take one back"} onClick={() => onPicked(picked.slice(0, -1))}>
        <Delete size={20} aria-hidden="true" />
      </button>
      <button type="button" className="dg-tile is-key" aria-label={zh ? "打字猜" : "Type instead"} onClick={onType}>
        <Keyboard size={20} aria-hidden="true" />
      </button>
    </div>
  );
}
