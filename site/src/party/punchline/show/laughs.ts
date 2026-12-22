import { useState } from "react";
import { useRoomEvent } from "../../../online/RoomContext";

/** Counts every 哈哈 somebody at the table throws, for the comedians on the stage to feel (Duel.tsx). */
export function useLaughs() {
  const [n, setN] = useState(0);
  useRoomEvent((e) => {
    if (e.k === "react" && e.r === "haha") setN((x) => x + 1);
  });
  return n;
}
