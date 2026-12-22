import { useEffect, useRef, useState } from "react";
import { sfx } from "../../lib/sfx";
import { useRoom } from "../../online/RoomContext";
import { fetchFaces } from "../../online/table/Guest";
import { BOTS } from "../../shared/euchre";
import type { EuchreView } from "../../shared/protocol";
import { RoundTag, TvShow, useLang, useSeats } from "../../tv/show";
import type { TvViewProps } from "../../tv/views";
import { Finale } from "./Finale";
import { lookOf, useShout } from "./people";
import { Table, type Who } from "./Board";
import "../../styles/tv-euchre.css";

const LAST_MS = 3400;

/**
 * 尤克牌 on the big screen: the same table, all four chairs round it, and only what's on it. Nobody's
 * hand: each seat shows how many cards it holds, their backs to the room.
 */
export default function TvEuchre({ v, sound }: TvViewProps<EuchreView>) {
  const { lang, zh, tx } = useLang();
  const { seat } = useSeats();
  const { room } = useRoom();
  const shout = useShout(v);
  useEffect(() => {
    const id = window.setTimeout(fetchFaces, 1500);
    return () => window.clearTimeout(id);
  }, []);
  const who = (i: number): Who => {
    const s = seat(v.seats[i]?.pid);
    return s ? { name: s.name, look: lookOf(s, room?.host), away: !s.on } : { name: BOTS[i].name[lang], bot: BOTS[i].id };
  };
  const over = v.phase === "end";
  const [ended, setEnded] = useState(over);
  const first = useRef(true);
  useEffect(() => {
    const now = first.current;
    first.current = false;
    if (!over) return setEnded(false);
    if (now) return setEnded(true);
    const id = window.setTimeout(() => {
      setEnded(true);
      if (sound) sfx.win();
    }, LAST_MS);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [over]);
  // (a big screen has no side of its own: seats 0 and 2 stand on the left)
  const shown = { ...v, mySeat: null, hand: [], legal: [] };
  const sides: [string, string] = [`${who(0).name} & ${who(2).name}`, `${who(1).name} & ${who(3).name}`];
  return (
    <TvShow
      game="euchre"
      className={`tveu is-${v.phase}`}
      phase={v.phase}
      round={<RoundTag>{v.handNo > 0 ? tx(`第 ${v.handNo} 手 · 先到 ${v.target} 分`, `Hand ${v.handNo} · first to ${v.target}`) : tx(`先到 ${v.target} 分`, `First to ${v.target}`)}</RoundTag>}
    >
      <Table v={shown} who={who} lang={lang} tv sound={sound} sides={sides} shout={shout}>
        {ended ? (L) => <Finale v={shown} who={who} L={L} lang={lang} sides={sides} tv /> : undefined}
      </Table>
      {v.phase === "setup" && <p className="tveu-note">{zh ? "主人在手机上安排座位、发牌" : "The host seats everyone and deals on their phone"}</p>}
    </TvShow>
  );
}
