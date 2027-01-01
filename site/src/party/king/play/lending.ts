import { Crown, type LucideIcon } from "lucide-react";
import { useMemo, useRef } from "react";
import { useRoom } from "../../../online/RoomContext";
import { GAME_BY_ID } from "../../../games/registry";
import type { T } from "../../../i18n";
import type { DrawView, KingView, TuneView } from "../../../shared/protocol";

/** (one that 真心话大冒险 has borrowed as well: what these need of it) */
export type On = Pick<NonNullable<KingView["play"]>, "at" | "game" | "who" | "v">;

/** Whose turn of another game it is, in words: the court's, or another game's that borrows one the same way. */
export type Home = { /** where the way out goes: 回大殿 */ back: T; /** ...as the exit sheet has it, and what it does to this turn */ exit: T; drop: T; icon: LucideIcon; /** the arrow's name on one phone */ stop: T; /** what else there is to do when the songs don't come */ lost: T; /** the light it goes back to */ gel: string };
export const COURT: Home = {
  back: { zh: "回大殿", en: "Back to court" },
  exit: { zh: "回国王的大殿", en: "Back to the court" },
  drop: { zh: "这一出不玩了，国王游戏接着来", en: "Drop this one and go on with King's Game" },
  icon: Crown,
  stop: { zh: "不玩了，回大殿", en: "Stop, back to the court" },
  lost: { zh: "点左上角的箭头，可以先回大殿", en: "The arrow at the top left takes you back to the court" },
  gel: GAME_BY_ID.king.gel,
};

/** The last this screen saw of the other game: it's still up while the curtain shuts on it. */
export function useLast(p: On | null | undefined) {
  const last = useRef<{ p: On; v: DrawView | TuneView } | null>(null);
  if (p?.v) last.current = { p, v: p.v };
  return last.current;
}

/** The other game's room: only the ones in it play, the king runs it, and what they do goes into the king's game. */
export function useLent(last: { p: On; v: DrawView | TuneView } | null, runs: boolean) {
  const { room, g } = useRoom();
  const p = last?.p;
  const v = last?.v;
  // (each turn is a lap of its own to 你画我猜, which keeps a lap's drawings)
  const view = useMemo(() => (v?.id === "draw" ? { ...v, lap: p!.at } : v), [v, p]);
  const as = useMemo(
    () => ({
      room: room && view ? { ...room, game: view, playing: view.id, seats: room.seats.map((s) => (s.watch || p!.who.includes(s.id) ? s : { ...s, watch: true })) } : room,
      isHost: runs,
      g: (x: string, rest: Record<string, unknown> = {}) => g("in", { g: { x, ...rest } }),
    }),
    [room, view, p, runs, g],
  );
  return { view, as };
}
