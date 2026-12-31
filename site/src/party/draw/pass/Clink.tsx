import { useState, type ReactNode } from "react";
import { Glass } from "../../../components/Glass";
import { haptic, sfx } from "../../../lib/sfx";
import { useRoom, useRoomEvent } from "../../../online/RoomContext";

/** How often two people have clinked since this screen began to tell: the table says when they drink, so every screen does it at once. `loud`: it is heard here (a phone beside a big screen keeps quiet by itself: lib/audio). */
export function useClink(loud: boolean) {
  const { me } = useRoom();
  const [hit, setHit] = useState(0);
  useRoomEvent((e) => {
    if (e.k !== "penalty" || !e.quiet) return;
    setHit((n) => n + 1);
    if (loud) sfx.clink();
    haptic(e.who.includes(me) ? [40, 50, 40, 50, 90] : 10);
  });
  return hit;
}

/** The two it went wrong between, face to face, with a glass each (`drinks`: which of them; nobody, when the table has a penalty of its own): they clink on `hit`. */
export function Clink({ who, size, hit, drinks }: { who: ReactNode[]; size: number; hit: number; drinks: boolean[] }) {
  return (
    <span className="dgp-clink" data-hit={hit ? "" : undefined}>
      {who.map((one, i) => (
        <span key={i} className={i ? "dgp-side is-right" : "dgp-side"}>
          {one}
          {drinks[i] && (
            <span className="dgp-glass" key={hit}>
              <Glass level={hit ? 0.62 : 0.94} size={size} />
            </span>
          )}
        </span>
      ))}
    </span>
  );
}
