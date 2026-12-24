import { seatColor } from "../../account/Avatar";
import type { One } from "../../games/PromptPeople";
import { useStore } from "../../store";
import { SeatFace } from "../People";
import { usePlayers } from "../players";
import { useRoom } from "../RoomContext";
import { Sitter } from "../table/Sitter";
import type { Mood } from "../table/Guest";
import { joinNames } from "./common";
import { photoOf } from "./truthSeat";

/** Everyone who plays (someone just watching isn't one of them), and how each is drawn: for 我从来没有's two screens (NetPrompts.tsx, NetWho.tsx). */
export function useSeated() {
  const { room, nameOf } = useRoom();
  const { lang } = useStore();
  const players = usePlayers();
  const seatOf = (pid: string) => room?.seats.find((s) => s.id === pid);
  const people: One[] = players.map((s) => ({ id: s.id, name: s.name, hue: seatColor(s) }));
  return {
    players,
    people,
    names: (ids: readonly string[]) => joinNames(ids.map(nameOf), lang),
    /** a small round face */
    face: (pid: string, size: number) => <SeatFace seat={seatOf(pid)} size={size} />,
    /** their own photo, when that's the face they show */
    photo: (pid: string, size: number) => photoOf(seatOf(pid), size),
    /** them, as they came tonight */
    stand: (pid: string, mood: Mood) => {
      const s = seatOf(pid);
      return s && <Sitter seat={s} crown={pid === room?.host} mood={s.on ? mood : "sleep"} />;
    },
  };
}
