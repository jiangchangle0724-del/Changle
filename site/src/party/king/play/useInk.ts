import { useEffect, useState } from "react";
import { useRoom } from "../../../online/RoomContext";
import { keepInk, type Ink } from "../../draw/Replay";

/** The drawing a turn of 你画我猜 has left on the table's board, for the edict to hang up (`at`: which turn; null: none). */
export function useInk(at: number | null): readonly Ink[] | null {
  const { strokes } = useRoom();
  const [ink, setInk] = useState<readonly Ink[] | null>(null);
  useEffect(() => {
    if (at === null) return setInk(null);
    const take = () => setInk(strokes.list.length ? keepInk(strokes.list) : null);
    take();
    // (a page that has just come back is sent the drawing a moment after the rest)
    return strokes.list.length ? undefined : strokes.subscribe(take);
  }, [at, strokes]);
  return ink;
}
