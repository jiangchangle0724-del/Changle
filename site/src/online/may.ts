import { useRoom } from "./RoomContext";
import { offAt } from "./shh";

/** What this phone may make the table hear and see now: lines, sounds; and `quiet`, whether the host keeps it from all of it (禁言). */
export function useMay() {
  const { room, me } = useRoom();
  const off = offAt(room);
  const quiet = !!room?.seats.some((s) => s.id === me && s.quiet);
  return { quiet, off, say: !quiet && !off.say, sound: !quiet && !off.sound };
}
