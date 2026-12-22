import { ChevronRight } from "lucide-react";
import { useRef } from "react";
import { haptic } from "../../lib/sfx";
import { Tick } from "../../lib/tick";
import { useStore } from "../../store";
import { Art } from "../../ui/Art";
import { useRoom } from "../RoomContext";
import { dishes, leaving, nextDish, readTonight } from "./menu";

/**
 * 换个游戏: on a game's last screen, for the host, under the game's own 再来一局. Everyone goes back to the table and it
 * turns to this dish by itself (Lobby.tsx), where 开始 is under the thumb; anyone can ask for another there.
 */
export function NextDish() {
  const { room, act } = useRoom();
  const { lang, tr } = useStore();
  const zh = lang === "zh";
  const from = room?.playing;
  // (the one it said first stays, whoever comes and goes meanwhile)
  const pick = useRef<ReturnType<typeof nextDish>>(undefined);
  if (from && room) pick.current ??= nextDish(dishes("truth"), room.seats, [...readTonight(), from], from);
  const next = pick.current;
  if (!from || !next) return null;
  return (
    <button
      type="button"
      className="next-dish"
      onClick={() => {
        haptic(12);
        leaving(from, next.id);
        act({ a: "end" });
      }}
    >
      <Art name={next.id} eager />
      <b>{zh ? "换个游戏" : "Another game"}</b>
      <span>{tr(next.name)}</span>
      <ChevronRight aria-hidden="true" />
      <Tick />
    </button>
  );
}
