import { useEffect, useState } from "react";
import { seatColor } from "../../account/Avatar";
import { Sheet } from "../../components/Sheet";
import { haptic, sfx } from "../../lib/sfx";
import { afterTap, Tick } from "../../lib/tick";
import { FIRE_AGAIN_MS, type FireSay } from "../../shared/protocol";
import { useStore } from "../../store";
import { Art } from "../../ui/Art";
import { useRoom } from "../RoomContext";
import { Guest } from "../table/Guest";
import { lastFire, warmFire } from "./Fireworks";
import { SAYS, tonight } from "./says";
import "./fire-sheet.css";

/** 放烟花: who for, then what for; the second tap sets them off. `to`: whoever it opened from, null for everyone. */
export function FireSheet({ to, onClose }: { to: string | null | undefined; onClose: () => void }) {
  const { room, me, now, act } = useRoom();
  const { lang } = useStore();
  const zh = lang === "zh";
  const open = to !== undefined;
  const [who, setWho] = useState<string | null>(null);
  const [wait, setWait] = useState(0);
  useEffect(() => {
    if (to !== undefined) setWho(to);
  }, [to]);
  // (one show at a time, and a breath after it: the table's rule, said here before anyone taps for nothing)
  useEffect(() => {
    if (!open) return;
    warmFire();
    const look = () => setWait(Math.max(0, Math.ceil((lastFire() + FIRE_AGAIN_MS - now()) / 1000)));
    look();
    const id = window.setInterval(look, 500);
    return () => window.clearInterval(id);
  }, [open, now]);
  if (!room) return null;
  const seats = room.seats.filter((s) => s.on || s.id === who);
  const go = (say: FireSay) => {
    if (wait) return;
    sfx.pop();
    haptic(18);
    act({ a: "fire", say, ...(who ? { pid: who } : {}) });
    afterTap(onClose);
  };
  return (
    <Sheet open={open} onClose={onClose} title={zh ? "放烟花" : "Fireworks"}>
      <div className="fire-pick">
        <div className="fire-who" role="radiogroup" aria-label={zh ? "给谁" : "For whom"}>
          <button type="button" role="radio" aria-checked={who === null} onClick={() => setWho(null)}>
            <Art name="rocket" className="fire-all" />
            <b>{zh ? "全桌" : "Everyone"}</b>
          </button>
          {seats.map((s) => (
            <button key={s.id} type="button" role="radio" aria-checked={who === s.id} onClick={() => setWho(s.id)}>
              <Guest c={seatColor(s)} hat={s.h} crown={s.id === room.host} mood={who === s.id ? "cheer" : "idle"} later />
              <b>{s.id === me ? (zh ? "我" : "Me") : s.name}</b>
            </button>
          ))}
        </div>
        <div className="fire-says">
          {tonight(who !== null).map((say) => (
            <button key={say} type="button" className="fire-say" disabled={wait > 0} onClick={() => go(say)}>
              <Art name={SAYS[say].art} />
              <b>{SAYS[say].say[lang]}</b>
              <Tick />
            </button>
          ))}
        </div>
        <p className="hint" role="status">
          {wait > 0 ? (zh ? `刚放完，${wait} 秒后再来` : `Just had some. Again in ${wait} s`) : zh ? "每台手机和电视一起放，人人都能点" : "On every phone and the TV at once. Everyone can tap"}
        </p>
      </div>
    </Sheet>
  );
}
