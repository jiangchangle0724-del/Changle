import type { RoomView } from "../shared/protocol";
import { watchable } from "../tv/views";

/** Is there a big screen at this table: a TV, or a phone that is one? */
export const onTv = (room: RoomView | null | undefined) => !!room && (room.screens > 0 || room.seats.some((s) => s.on && s.watch));

const watches = (room: RoomView, me: string | null) => room.seats.some((s) => s.id === me && s.watch);

/** This phone is the big screen just now, picture and all (tv/Watch.tsx). Not the host's: the game waits on the host's buttons. */
export function isTv(room: RoomView | null | undefined, me: string | null): boolean {
  if (!room || room.host === me || !watches(room, me)) return false;
  const g = room.game;
  // (木头人蹦迪's camera is a watching phone that judges: it gets the game's own screen)
  return !g || (watchable(g.id) && !(g.id === "freeze" && g.cam === me));
}

/** Does what people throw at the table (a shout, a line, a sound) come up on this phone? With a big screen it is there, and nowhere else (Steve, 2026-12-25). */
export const hasNoise = (room: RoomView | null | undefined, me: string | null) => !!room && (!onTv(room) || watches(room, me));

/** ...and is it heard on this phone? Where it comes up, and on every phone while no big screen here can be heard (tv/mute.ts). */
export const hears = (room: RoomView | null | undefined, me: string | null) => hasNoise(room, me) || !!room?.mute;
