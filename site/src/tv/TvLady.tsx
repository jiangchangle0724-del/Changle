import { useEffect, useRef, useState } from "react";
import { Lady, type LadyNow } from "../games/rogueLady";
import { hushLady, ladyLine, ladySays, warmLady } from "../games/rogueLadyVoice";
import { useRoomEvent } from "../online/RoomContext";
import type { RoomView } from "../shared/protocol";
import { useStore } from "../store";

/** How long she stays once she has said her piece. */
const LINGERS_MS = 2600;

/**
 * 流氓十三张's 小姐 on the big screen: whoever drew the 2 has come over to whoever is drinking, and she is on
 * at the side of it, beside the stamp or after it has gone. `sound`: this screen speaks for the table.
 */
export function TvLady({ room, sound }: { room: RoomView; sound: boolean }) {
  const { lang } = useStore();
  const [on, setOn] = useState<(Pick<LadyNow, "id" | "n" | "take" | "mute"> & { name: string }) | null>(null);
  const [leaving, setLeaving] = useState(false);
  const timers = useRef<number[]>([]);
  const clear = () => timers.current.splice(0).forEach((t) => window.clearTimeout(t));
  const rogue = room.playing === "rogue";
  const there = room.game?.id === "rogue" && !!room.game.holders.buddy;
  useEffect(() => {
    if (there && sound) warmLady(lang, "more");
  }, [there, sound, lang]);
  useEffect(
    () => () => {
      clear();
      hushLady();
    },
    [],
  );
  useRoomEvent((e) => {
    if (e.k !== "lady" || !ladyLine(e.line)) return;
    const stays = (long: number) => {
      clear();
      timers.current.push(
        window.setTimeout(() => setLeaving(true), long * 1000 + LINGERS_MS),
        window.setTimeout(() => setOn(null), long * 1000 + LINGERS_MS + 420),
      );
    };
    const long = ladySays(e.line, lang, sound, (how) => {
      setOn((was) => was && (how === "mute" ? { ...was, mute: true } : { ...was, take: was.take + 1 }));
      if (how === "late") stays(long);
    });
    setLeaving(false);
    setOn((was) => ({ id: e.line, n: (was?.n ?? 0) + 1, take: 0, mute: false, name: room.seats.find((s) => s.id === e.pid)?.name ?? "" }));
    stays(long);
  });
  if (!on || !rogue) return null;
  return (
    <div className={`tv-lady ${leaving ? "is-leaving" : ""}`} role="status">
      <Lady {...on} lang={lang} />
    </div>
  );
}
