import { useEffect, useRef, useState } from "react";
import { Sheet } from "../../components/Sheet";
import { haptic, sfx } from "../../lib/sfx";
import { afterTap, Tick } from "../../lib/tick";
import { FIRE_AGAIN_MS, type FireSay } from "../../shared/protocol";
import { useStore } from "../../store";
import { Art } from "../../ui/Art";
import { useRoom } from "../RoomContext";
import { Sitter } from "../table/Sitter";
import { lastFire, warmFire } from "./Fireworks";
import { placeCard, SAYS, tonight } from "./says";
import "./fire-sheet.css";

/**
 * 庆祝: who for, then what for; the second tap starts it, on every screen. Or the other way round: 生日快乐 with nobody
 * chosen asks whose it is, and that tap does. `to`: whoever it opened from, null for everyone.
 */
export function FireSheet({ to, onClose }: { to: string | null | undefined; onClose: () => void }) {
  const { room, me, now, act } = useRoom();
  const { lang } = useStore();
  const zh = lang === "zh";
  const open = to !== undefined;
  const [who, setWho] = useState<string | null>(null);
  const [whose, setWhose] = useState(false);
  const [wait, setWait] = useState(0);
  const row = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (to === undefined) return;
    setWho(to);
    setWhose(false);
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
  const go = (say: FireSay, pid: string | null) => {
    if (wait) return;
    sfx.pop();
    haptic(18);
    act({ a: "fire", say, ...(pid ? { pid } : {}) });
    afterTap(onClose);
  };
  // (somebody alone at the table has only themselves to wish)
  const asks = (say: FireSay) => say === "birthday" && !who && seats.length > 1;
  const choose = (say: FireSay) => {
    if (!asks(say)) return go(say, who ?? (say === "birthday" ? seats[0].id : null));
    sfx.tap();
    haptic(8);
    setWhose(!whose);
    row.current?.scrollTo({ left: 0 });
  };
  const ask = whose && !who && !wait;
  return (
    <Sheet open={open} onClose={onClose} title={ask ? (zh ? "谁过生日？" : "Whose birthday?") : zh ? "庆祝一下" : "Celebrate"}>
      <div className="fire-pick" data-ask={ask || undefined}>
        <div className="fire-who" ref={row} role={ask ? "group" : "radiogroup"} aria-label={ask ? (zh ? "谁过生日" : "Whose birthday") : zh ? "给谁" : "For whom"}>
          {!ask && (
            <button type="button" role="radio" aria-checked={who === null} onClick={() => setWho(null)}>
              <Art name="rocket" className="fire-all" />
              <b>{zh ? "全桌" : "Everyone"}</b>
            </button>
          )}
          {seats.map((s) => (
            <button key={s.id} type="button" role={ask ? undefined : "radio"} aria-checked={ask ? undefined : who === s.id} onClick={() => (ask ? go("birthday", s.id) : setWho(s.id))}>
              <Sitter seat={s} crown={s.id === room.host} mood={ask ? "wave" : who === s.id ? "cheer" : "idle"} later />
              <b>{s.id === me ? (zh ? "我" : "Me") : s.name}</b>
              {ask && <Tick />}
            </button>
          ))}
          {/* (someone with no phone at this table: the sky wishes them without a name) */}
          {ask && (
            <button type="button" onClick={() => go("birthday", null)}>
              <Art name="cake" className="fire-all" />
              <b>{zh ? "别人" : "Other"}</b>
              <Tick />
            </button>
          )}
        </div>
        <div className="fire-says">
          {tonight(who !== null).map((say) => (
            <button key={say} type="button" className="fire-say" disabled={wait > 0} aria-pressed={asks(say) ? ask : undefined} onClick={() => choose(say)}>
              <img className="fire-card" src={placeCard(say)} alt="" width={360} height={240} draggable={false} />
              <Art name={SAYS[say].art} />
              <b>{SAYS[say].say[lang]}</b>
              <Tick />
            </button>
          ))}
        </div>
        <p className="hint" role="status">
          {wait > 0 ? (zh ? `刚庆祝完，${wait} 秒后再来` : `Just had one. Again in ${wait} s`) : ask ? (zh ? "点一下过生日的人，马上开始" : "Tap whoever it is, and it begins") : zh ? "电视和每台手机一起来，人人都能扔" : "On the TV and every phone at once. Everyone can throw"}
        </p>
      </div>
    </Sheet>
  );
}
