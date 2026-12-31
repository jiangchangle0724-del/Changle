import type { CSSProperties, ReactNode } from "react";
import { SEAT_COLORS } from "../../shared/looks";

/**
 * Somebody small, wherever there is only room for a face: themselves standing in a round of their colour, hat and
 * ears out over its edge (guest.css). The same size as a photo or a letter in a circle (account/Avatar.tsx). `label`:
 * their name, where it isn't written beside them.
 */
export function RoundFace({ c, size, label, className = "", children }: { c: number; size: number; label?: string; className?: string; children: ReactNode }) {
  return (
    <span className={`avatar seat-guest ${className}`} data-small={size < 44 || undefined} style={{ width: size, height: size, ["--tc" as string]: SEAT_COLORS[c] } as CSSProperties} {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}>
      {children}
    </span>
  );
}
