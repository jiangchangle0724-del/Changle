import { useEffect, useRef, useState } from "react";
import { Lady } from "../games/rogueLady";
import { hushLady, ladyLine, ladySays, warmLady } from "../games/rogueLadyVoice";
import { useRoomEvent } from "../online/RoomContext";
import type { RoomView } from "../shared/protocol";
import { useStore } from "../store";

/** How long she stays once she has said her piece. */
const LINGERS_MS = 2600;

/**
 * 流氓十三张's 小姐 on the big screen: somebody's phone has had her over to whoever is drinking, and she comes
 * on at the side of it, beside the stamp or after it has gone. `sound`: this screen speaks for the table.
 */
export function TvLady({ room, sound }: { room: RoomView; sound: boolean }) {
  const { lang } = useStore();
  const [on, setOn] = useState<{ id: string; n: number } | null>(null);
  const [leaving, setLeaving] = useState(false);
  const timers = useRef<number[]>([]);
  const clear = () => timers.current.splice(0).forEach((t) => window.clearTimeout(t));
  const rogue = room.playing === "rogue";
  useEffect(() => {
    if (rogue && sound) warmLady(lang, "more");
  }, [rogue, sound, lang]);
  useEffect(
    () => () => {
      clear();
      hushLady();
    },
    [],
  );
  useRoomEvent((e) => {
    if (e.k !== "lady" || !ladyLine(e.line)) return;
    clear();
    const long = ladySays(e.line, lang, sound);
    setLeaving(false);
    setOn((was) => ({ id: e.line, n: (was?.n ?? 0) + 1 }));
    timers.current.push(
      window.setTimeout(() => setLeaving(true), long * 1000 + LINGERS_MS),
      window.setTimeout(() => setOn(null), long * 1000 + LINGERS_MS + 420),
    );
  });
  if (!on || !rogue) return null;
  return (
    <div className={`tv-lady ${leaving ? "is-leaving" : ""}`} role="status">
      <Lady id={on.id} n={on.n} lang={lang} />
    </div>
  );
}
