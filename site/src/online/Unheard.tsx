import { VolumeX } from "lucide-react";
import { useStore } from "../store";
import { useRoom } from "./RoomContext";

/**
 * The big screen has the table's sound (oneSound.ts) and its browser won't let it be heard before somebody taps it: with
 * the phones silent as well nobody hears anything, and the one line that says why is on the big screen, across the room.
 * So the host's phone says it too, until it has been done.
 */
export const useUnheard = () => {
  const { room, isHost } = useRoom();
  // (打碟 asks for its own tap)
  return isHost && !!room?.mute && room.playing !== "dj";
};

/** At the top of a game. (In the lobby it has a card of its own: Lobby.tsx) */
export function Unheard() {
  const { lang } = useStore();
  return (
    <div className="net-banner is-unheard" role="status">
      <VolumeX size={16} aria-hidden="true" />
      <span>{lang === "zh" ? "大屏还没有声音：去点一下大屏" : "The big screen is silent: go and tap it once"}</span>
    </div>
  );
}
