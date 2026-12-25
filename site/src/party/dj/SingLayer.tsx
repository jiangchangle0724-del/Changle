/**
 * 唱歌模式 on the big screen (Steve on Dec 2): while someone sings, their name over the karaoke video
 * with the cheers counted, and every phone's 👏 🔥 ❤️ 🎉 flying up the right side; when the song
 * ends, who sang it and how many cheers, for a few seconds. With reduced motion the cheers don't
 * fly: the count goes up.
 */
import { Mic } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useRoom, useRoomEvent } from "../../online/RoomContext";
import type { DjView } from "../../shared/protocol";
import { CHEERS } from "./deck/words";
import { Toy } from "./toys";

/** a cheer's flight up the screen, and the most in the air at once */
const FLY_MS = 2600;
const MOST = 36;
/** how long 唱完了 stays up */
const DONE_MS = 5500;

type Bit = { id: number; k: number; x: number; drift: number; size: number; turn: number };

export function SingLayer({ v, zh, nameOf }: { v: DjView; zh: boolean; nameOf: (pid: string) => string }) {
  const { now: clock } = useRoom();
  const d = v.deck;
  const song = d?.song?.sing ? d.song : null;
  const [bits, setBits] = useState<Bit[]>([]);
  const seq = useRef(0);
  useRoomEvent((e) => {
    if (e.k !== "fx" || e.fx !== "cheer") return;
    const k = Math.max(0, Math.min(CHEERS.length - 1, e.data?.[0] ?? 0));
    const id = ++seq.current;
    // (spread over the right side, each its own size, drift and tilt)
    const r = (n: number) => ((id * n) % 97) / 97;
    setBits((list) => [...list.slice(-(MOST - 1)), { id, k, x: 6 + r(37) * 24, drift: (r(53) - 0.5) * 120, size: 56 + r(71) * 36, turn: (r(29) - 0.5) * 40 }]);
    window.setTimeout(() => setBits((list) => list.filter((b) => b.id !== id)), FLY_MS);
  });
  // 唱完了: the song sung just now, once
  const sung = d?.sung ?? null;
  const [done, setDone] = useState<(NonNullable<typeof sung> & { left: number }) | null>(null);
  const doneAt = sung?.at ?? 0;
  useEffect(() => {
    const left = sung ? DONE_MS - Math.max(0, clock() - sung.at) : 0;
    if (!sung || left < 1000) return;
    setDone({ ...sung, left });
    const t = window.setTimeout(() => setDone(null), left);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doneAt]);
  const n = song?.cheers ?? 0;
  return (
    <>
      {song && (
        <div className="dj-sing" role="status">
          <span className="dj-sing-mic" aria-hidden="true">
            <Mic size={34} strokeWidth={2.4} />
          </span>
          <span className="dj-sing-who">
            <b>{nameOf(song.by)}</b>
            {zh ? " 在唱" : " is singing"}
          </span>
          <span className="dj-sing-eq" aria-hidden="true">
            <i />
            <i />
            <i />
            <i />
          </span>
          {n > 0 && (
            <span key={n} className="dj-sing-n">
              <Toy name="clap" /> {n}
            </span>
          )}
        </div>
      )}
      {song && bits.length > 0 && (
        <div className="dj-cheers" aria-hidden="true">
          {bits.map((b) => (
            <span key={b.id} className="dj-cheer" style={{ right: `${b.x}%`, fontSize: `${b.size}px`, ["--drift" as string]: `${b.drift}px`, ["--turn" as string]: `${b.turn}deg` }}>
              <Toy name={CHEERS[b.k]} />
            </span>
          ))}
        </div>
      )}
      {/* (straight on with the next song: at the top, smaller, that one's picture in sight) */}
      {done && v.phase !== "end" && (
        <div className={`dj-sung${d?.song ? " is-next" : ""}`} role="status" style={{ ["--done-ms" as string]: `${done.left}ms` }}>
          <span className="dj-sung-card">
            <span className="dj-sung-mic" aria-hidden="true">
              <Toy name="mic" />
            </span>
            <span className="dj-sung-who">{zh ? `${nameOf(done.by)} 唱完了！` : `${nameOf(done.by)} just sang!`}</span>
            <span className="dj-sung-n">{done.n > 0 ? (zh ? `全场 ${done.n} 次喝彩` : `${done.n} cheers from the room`) : zh ? `掌声送给 ${nameOf(done.by)}！` : `A round of applause for ${nameOf(done.by)}!`}</span>
          </span>
        </div>
      )}
    </>
  );
}
