import { useEffect, useLayoutEffect, useState, useSyncExternalStore } from "react";
import type { RoomView } from "../shared/protocol";
import { quieten } from "./aloud";
import { isTv } from "./onTv";

/**
 * One table, one loudspeaker (Steve, 2026-12-26: 「联机大屏模式下，只应该大屏有声音」). With a big screen at the table, a TV, an iPad
 * or a computer, or somebody's phone that is one, everything that is heard comes out of it, and the phones are silent:
 * the games, the lobby, penalties, voices, music. They still buzz in the hand. Without one the phones sound, as ever.
 */

/** The big screen has been gone this long before the phones sound again: one that lost its Wi-Fi for a moment, or was opened again, is back by then. */
const GONE_MS = 8000;

/** The sound button on a phone that is a big screen (tv/Watch.tsx): the table's sound from here or not; null, nobody pressed it. */
let pick: boolean | null = null;
const fns = new Set<() => void>();
export function pickSound(on: boolean | null) {
  if (pick === on) return;
  pick = on;
  // (in the tap itself: an iPhone starts its sound nowhere else)
  if (on) quieten(false);
  fns.forEach((f) => f());
}
const hear = (f: () => void) => {
  fns.add(f);
  return () => {
    fns.delete(f);
  };
};
export const usePicked = () => useSyncExternalStore(hear, () => pick, () => null);

/** Does a phone that is a big screen sound the table? By itself when there is no other one; the button decides otherwise. */
export const soundsHere = (room: RoomView | null, picked: boolean | null) => picked ?? (room?.screens ?? 0) === 0;

/** Is this table's sound for another device to make? */
export function elsewhere(room: RoomView | null, me: string, picked: boolean | null): boolean {
  if (!room) return false;
  if (isTv(room, me)) return !soundsHere(room, picked);
  return room.screens > 0 || room.seats.some((s) => s.on && isTv(room, s.id));
}

/**
 * The music waits at the door. Whose it is to play is known once this phone sits: ten people putting their names in under
 * a TV that plays the same song were ten songs. (Loaded by itself, as the site loads it: it isn't in this page's first download.)
 */
export function useQuietDoor(waits: boolean) {
  useEffect(() => {
    if (!waits) return;
    let over = false;
    let go: (() => void) | undefined;
    void import("../lib/music").then((m) => {
      if (!over) go = m.holdBackground();
    });
    return () => {
      over = true;
      go?.();
    };
  }, [waits]);
}

/** The table's page is here: from now on it says when the music waits (`useQuietDoor` has had its turn by then). */
export function useDoor() {
  useEffect(() => void import("../lib/music").then((m) => window.setTimeout(m.openDoor)), []);
}

/** Keeps a phone at a table quiet while the big screen has the sound, and says whether it does. */
export function useOneSound(room: RoomView | null, me: string): boolean {
  const picked = usePicked();
  const now = elsewhere(room, me, picked);
  const here = isTv(room, me);
  const [held, setHeld] = useState(now);
  useEffect(() => {
    if (now) return setHeld(true);
    if (here) return setHeld(false);
    const id = window.setTimeout(() => setHeld(false), GONE_MS);
    return () => window.clearTimeout(id);
  }, [now, here]);
  const quiet = now || (held && !here);
  // (before anything on this screen makes its first sound: what plays starts after this)
  useLayoutEffect(() => quieten(quiet), [quiet]);
  // (no big screen any more: its button starts over the next time)
  useEffect(() => {
    if (!here) pickSound(null);
  }, [here]);
  // the table is left, and the phone is its owner's again
  useLayoutEffect(
    () => () => {
      pickSound(null);
      quieten(false);
    },
    [],
  );
  return quiet;
}
