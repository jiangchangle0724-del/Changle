import { GAME_NOISE, isNoise, type Action, type Off, type RoomEvent, type RoomView } from "../shared/protocol";

const BOTH: Off = { say: true, sound: true };
/** What the host has turned off for everybody. (A rooms server from before 2027-01-02 has one word for both.) */
export const offAt = (room: RoomView | null | undefined): Off => room?.off ?? (room?.hush ? BOTH : {});

/** What comes of a tap the host has a say in, when that is nothing: this phone is kept quiet (禁言), or nobody's lines, or sounds, are wanted now. The rooms server goes by the same (engine/room.ts); here whoever tapped hears why (Edges.tsx). */
export function refused(room: RoomView | null, me: string, a: Action): Extract<RoomEvent, { k: "shh" }> | null {
  const kind = a.a === "g" ? GAME_NOISE[`${room?.game?.id}.${a.g.x}`] : isNoise(a) ? "fun" : undefined;
  if (!room || !kind) return null;
  if (room.seats.some((s) => s.id === me && s.quiet)) return { k: "shh" };
  return kind !== "fun" && offAt(room)[kind] ? { k: "shh", off: kind } : null;
}
