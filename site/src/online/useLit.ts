import { useEffect, useState } from "react";
import { useWakeLock } from "../lib/wakeLock";
import type { RoomView } from "../shared/protocol";

const QUIET_MS = 10 * 60_000;

/**
 * The phone stays lit while anything is going on at the table. A locked phone drops its line, and its owner
 * finds out it was their turn after a face scan and a reconnection. After ten minutes in which nothing
 * happened here or at the table, it may sleep; a touch wakes this up again. `true`: one phone passed round
 * the table (七八九), which would ask its owner's face for every turn.
 */
export function useLit(room: RoomView | true | null) {
  const [lit, setLit] = useState(true);
  useEffect(() => {
    let id = 0;
    const stir = () => {
      setLit(true);
      window.clearTimeout(id);
      id = window.setTimeout(() => setLit(false), QUIET_MS);
    };
    stir();
    window.addEventListener("pointerdown", stir);
    return () => {
      window.clearTimeout(id);
      window.removeEventListener("pointerdown", stir);
    };
    // (the table sends itself again whenever something changes)
  }, [room]);
  useWakeLock(!!room && lit);
}
